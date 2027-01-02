// 数据层编排：远程拉取 → 校验清洗 → 内存缓存 + 工作副本/备份落盘（Electron 相关 API 保持薄壳）
import { app, dialog } from 'electron'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync
} from 'fs'
import { join } from 'path'
import { REMOTE_URLS } from '../shared/types'
import { withCacheBust } from '../shared/refresh'
import { openMuxed } from '../shared/mcx'
import type {
  BoxInfo,
  DataSnapshot,
  ResourceData,
  RestoreTarget,
  VersionLog
} from '../shared/types'
import { backupFileName, pruneBackupNames } from './data/backup'
import { shouldRefetch } from './data/sync'
import { requestText } from './netRequest'
import { noRetryError, withRetry } from '../shared/retry'
import {
  DataFileError,
  mergeBoxInfo,
  parseLooseJson,
  validateAnnouncement,
  validateBoxInfo,
  validateResources,
  validateVersionLogs
} from '../shared/validate'

const KEEP_BACKUPS = 10
const FETCH_TIMEOUT_MS = 10_000

// v2.2.0：box.json 应用信息嵌入包内（resources/box.json，随 asar 打包），
// 远程不可达/未配置时以此默认值兜底——应用信息永远有值，不依赖网络
// v2.3.1：文件缺失/损坏时最终回落到 shared 常量 EMBEDDED_BOX（双端同源）
// v2.4.0：打包态嵌入文件换 MCX 加密容器 box.mcx（构建时由 box.json 加密生成），
// 开发态仍读明文 box.json；两者都走 openMuxed 自动识别
import { resourcesRoot } from './paths'
import { EMBEDDED_BOX } from '../shared/embeddedBox'

function loadEmbeddedBox(): BoxInfo {
  try {
    // 打包态：process.resourcesPath/box.mcx（加密）；开发态：项目根 resources/box.json（明文）
    const embedded = [
      join(process.resourcesPath || '', 'box.mcx'),
      join(resourcesRoot(), 'box.json')
    ].find((p) => p && existsSync(p))
    if (embedded) {
      const parsed = parseLooseJson(openMuxed(readFileSync(embedded, 'utf-8')))
      const validated = validateBoxInfo(parsed)
      if (validated) return validated
    }
  } catch {
    // 读取/解析失败走常量兜底
  }
  return EMBEDDED_BOX
}

const WORK_FILES = {
  resources: 'resources.json',
  /** 公告（v2.2.0 起独立文件） */
  announcement: 'announcement.json',
  box: 'box.json',
  /** 版本更新日志（v2.2.0 起独立文件） */
  versionLogs: 'boxbbgxrz.json'
} as const

type WorkKey = keyof typeof WORK_FILES

// PRD 6.3 备份名示例 resource-YYYYMMDD-HHmmss.json.bak
function backupKind(key: WorkKey): string {
  return key === 'resources' ? 'resource' : key
}

interface MemoryState {
  data: ResourceData
  box: BoxInfo | null
  /** 版本日志（boxbbgxrz.json 独立文件；新→旧） */
  versionLogs: VersionLog[]
  offline: boolean
  lastSync: number | null
  warnings: string[]
}

function emptyResourceData(): ResourceData {
  return { resources: [], version_logs: [], announcement: null }
}

let state: MemoryState | null = null

function userDir(): string {
  return app.getPath('userData')
}

function dataDir(): string {
  return join(userDir(), 'data')
}

function backupDir(): string {
  return join(userDir(), 'backups')
}

function lastSyncPath(): string {
  return join(userDir(), 'last-sync.json')
}

function workPath(key: WorkKey): string {
  return join(dataDir(), WORK_FILES[key])
}

function ensureDirs(): void {
  mkdirSync(dataDir(), { recursive: true })
  mkdirSync(backupDir(), { recursive: true })
}

function msg(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

function atomicWrite(path: string, text: string): void {
  const tmp = `${path}.tmp`
  try {
    writeFileSync(tmp, text, 'utf-8')
    renameSync(tmp, path)
  } catch {
    // rename 失败（目标被占用等）退化为直接写
    writeFileSync(path, text, 'utf-8')
  }
}

function backupWork(key: WorkKey): void {
  ensureDirs()
  const path = workPath(key)
  if (!existsSync(path)) return
  copyFileSync(path, join(backupDir(), backupFileName(backupKind(key), new Date())))
  rotateBackups(backupKind(key))
}

function rotateBackups(kind: string): void {
  const names = readdirSync(backupDir()).filter(
    (n) => n.startsWith(`${kind}-`) && n.endsWith('.json.bak')
  )
  for (const n of pruneBackupNames(names, KEEP_BACKUPS)) {
    try {
      unlinkSync(join(backupDir(), n))
    } catch {
      // 删除失败忽略，下次轮转再试
    }
  }
}

// 内容有变化才写盘；写前自动备份旧数据（PRD 6.3）
function persistWork(key: WorkKey, rawText: string): void {
  const path = workPath(key)
  if (existsSync(path)) {
    if (readFileSync(path, 'utf-8') === rawText) return
    backupWork(key)
  }
  atomicWrite(path, rawText)
}

async function fetchJson(url: string): Promise<unknown> {
  // v2.8.1：连接被重置时重试（服务器/网络间歇性 ECONNRESET）；HTTP 非 2xx 不重试
  return withRetry(async () => {
    const { status, text } = await requestText(url, FETCH_TIMEOUT_MS)
    if (status < 200 || status >= 300) throw noRetryError(`HTTP ${status}`)
    // v2.4.0 MCX：.mcx 加密文件自动解密；服务器数据面只走 .mcx（openMuxed 明文直通仅为防御兜底，正常不会命中）
    return parseLooseJson(openMuxed(text))
  })
}

function loadFromDisk(): MemoryState {
  const warnings: string[] = []
  let data = emptyResourceData()
  let box: BoxInfo | null = null
  let versionLogs: VersionLog[] = []

  const resourcesPath = workPath('resources')
  if (existsSync(resourcesPath)) {
    try {
      const raw = parseLooseJson(readFileSync(resourcesPath, 'utf-8'))
      const clean = validateResources(raw)
      data = {
        resources: clean.valid,
        version_logs: [],
        announcement: data.announcement
      }
      warnings.push(...clean.errors)
    } catch (e) {
      warnings.push(`本地 resources.json 无效已忽略：${msg(e)}`)
    }
  }

  // 公告（v2.2.0 起独立文件 announcement.json）
  const announcementPath = workPath('announcement')
  if (existsSync(announcementPath)) {
    try {
      const ann = validateAnnouncement(parseLooseJson(readFileSync(announcementPath, 'utf-8')))
      if (ann) data = { ...data, announcement: ann }
    } catch (e) {
      warnings.push(`本地 announcement.json 无效已忽略：${msg(e)}`)
    }
  }

  const boxPath = workPath('box')
  if (existsSync(boxPath)) {
    try {
      box = validateBoxInfo(parseLooseJson(readFileSync(boxPath, 'utf-8')))
    } catch (e) {
      warnings.push(`本地 box.json 无效已忽略：${msg(e)}`)
    }
  }

  const logsPath = workPath('versionLogs')
  if (existsSync(logsPath)) {
    try {
      versionLogs = validateVersionLogs(parseLooseJson(readFileSync(logsPath, 'utf-8')))
    } catch (e) {
      warnings.push(`本地 boxbbgxrz.json 无效已忽略：${msg(e)}`)
    }
  }

  let lastSync: number | null = null
  try {
    if (existsSync(lastSyncPath())) {
      const parsed = JSON.parse(readFileSync(lastSyncPath(), 'utf-8')) as Record<string, unknown>
      const v = parsed['lastSync']
      if (typeof v === 'number') lastSync = v
    }
  } catch {
    // last-sync 损坏视作从未同步
  }

  const s: MemoryState = {
    data,
    // v2.2.0：无本地缓存时用包内嵌入 box.json 兜底（应用信息永远有值）；
    // v2.3.1：字段级合并——本地缺的字段用嵌入值补齐（通用密钥/应用简介常显）
    box: mergeBoxInfo(loadEmbeddedBox(), box),
    versionLogs,
    offline: true, // 磁盘数据视作离线态，远程刷新成功后置 false
    lastSync,
    warnings
  }
  state = s
  return s
}

function getMemory(): MemoryState {
  return state ?? loadFromDisk()
}

export function getSnapshot(): DataSnapshot {
  const s = getMemory()
  return {
    data: s.data,
    box: s.box,
    versionLogs: s.versionLogs,
    offline: s.offline,
    lastSync: s.lastSync,
    warnings: [...s.warnings]
  }
}

export async function refreshRemote(force = false): Promise<DataSnapshot> {
  const s = getMemory()
  if (!force && !shouldRefetch(s.lastSync, Date.now())) return getSnapshot()
  ensureDirs()

  // v2.3.2：用户主动强刷（下拉刷新/刷新按钮）时带时间戳参数击穿静态托管缓存，
  // 保证拉到服务器上的最新内容；后台节流刷新不带参数（正常走 CDN 命中）
  const url = (u: string): string => (force ? withCacheBust(u) : u)
  // v2.8.1：顺序拉取（每路自带重试），避免并发突发被服务器重置
  const results: PromiseSettledResult<unknown>[] = []
  for (const u of [
    REMOTE_URLS.resources,
    REMOTE_URLS.announcement,
    REMOTE_URLS.box,
    REMOTE_URLS.versionLogs
  ]) {
    try {
      results.push({ status: 'fulfilled', value: await fetchJson(url(u)) })
    } catch (e) {
      results.push({ status: 'rejected', reason: e })
    }
  }

  const warnings: string[] = []
  let okCount = 0

  // 1. 资源
  const resourcesResult = results[0]
  if (resourcesResult && resourcesResult.status === 'fulfilled') {
    try {
      const clean = validateResources(resourcesResult.value)
      s.data = {
        resources: clean.valid,
        version_logs: [],
        announcement: s.data.announcement
      }
      warnings.push(...clean.errors)
      persistWork('resources', JSON.stringify(resourcesResult.value, null, 2))
      okCount++
    } catch (e) {
      warnings.push(`resources.mcx 解析失败（保留本地数据）：${msg(e)}`)
    }
  } else if (resourcesResult && resourcesResult.status === 'rejected') {
    warnings.push(`resources.mcx 获取失败：${msg(resourcesResult.reason)}`)
  }

  // 2. 公告（独立文件）
  const announcementResult = results[1]
  if (announcementResult && announcementResult.status === 'fulfilled') {
    try {
      const ann = validateAnnouncement(announcementResult.value)
      s.data = { ...s.data, announcement: ann }
      if (ann) {
        persistWork('announcement', JSON.stringify(announcementResult.value, null, 2))
        okCount++
      }
    } catch (e) {
      warnings.push(`announcement.mcx 解析失败（保留本地数据）：${msg(e)}`)
    }
  } else if (announcementResult && announcementResult.status === 'rejected') {
    // 公告独立失败不影响其他数据；本地缓存/空公告保留
    warnings.push(`announcement.mcx 获取失败：${msg(announcementResult.reason)}`)
  }

  // 3. 应用信息（嵌入包内兜底；v2.3.1 字段级合并：远端缺的字段用嵌入默认补齐）
  const boxResult = results[2]
  if (boxResult && boxResult.status === 'fulfilled') {
    try {
      const info = validateBoxInfo(boxResult.value)
      if (!info) throw new DataFileError('缺少 app_name')
      s.box = mergeBoxInfo(loadEmbeddedBox(), info)
      persistWork('box', JSON.stringify(boxResult.value, null, 2))
      okCount++
    } catch (e) {
      warnings.push(`box.mcx 解析失败（用包内默认）：${msg(e)}`)
      s.box = s.box ?? loadEmbeddedBox()
    }
  } else if (boxResult && boxResult.status === 'rejected') {
    s.box = s.box ?? loadEmbeddedBox()
    if (s.box) okCount++
    else warnings.push(`box.mcx 获取失败且无包内默认：${msg(boxResult.reason)}`)
  }

  // 4. 版本日志（独立文件）
  const logsResult = results[3]
  if (logsResult && logsResult.status === 'fulfilled') {
    try {
      s.versionLogs = validateVersionLogs(logsResult.value)
      persistWork('versionLogs', JSON.stringify(logsResult.value, null, 2))
      okCount++
    } catch (e) {
      warnings.push(`boxbbgxrz.mcx 解析失败（保留本地数据）：${msg(e)}`)
    }
  } else if (logsResult && logsResult.status === 'rejected') {
    warnings.push(`boxbbgxrz.mcx 获取失败：${msg(logsResult.reason)}`)
  }

  s.warnings = warnings
  s.offline = okCount === 0
  // v2.3.2 修复：4 文件协议下全成功 okCount=4，原「=== 3」永不成立导致
  // lastSync 从不落盘、5 分钟节流彻底失效；改为「≥3 即视为同步成功」
  if (okCount >= 3) {
    s.lastSync = Date.now()
    atomicWrite(lastSyncPath(), JSON.stringify({ lastSync: s.lastSync }, null, 2))
  }
  return getSnapshot()
}

// 手动恢复（PRD 6.3）：恢复前自动备份当前数据；取消返回 false
export async function restoreFromFile(target: RestoreTarget): Promise<boolean> {
  const s = getMemory()
  const picked = await dialog.showOpenDialog({
    title:
      target === 'resources'
        ? '选择 resources.mcx 以恢复资源数据（旧版 .json 也支持）'
        : '选择 box.mcx 以恢复应用信息（旧版 .json 也支持）',
    // v2.4.0 MCX：.mcx 自动解密；本地 .json 备份文件同样可恢复（openMuxed 明文直通）
    filters: [
      { name: 'MCX 数据文件', extensions: ['mcx'] },
      { name: 'JSON', extensions: ['json'] }
    ],
    properties: ['openFile']
  })
  if (picked.canceled || picked.filePaths.length === 0) return false
  const file = picked.filePaths[0]
  if (!file) return false

  try {
    // v2.4.0 MCX：.mcx 自动解密，明文 .json 备份原样通过
    const raw = parseLooseJson(openMuxed(readFileSync(file, 'utf-8')))
    if (target === 'resources') {
      const clean = validateResources(raw)
      backupWork('resources')
      atomicWrite(workPath('resources'), JSON.stringify(raw, null, 2))
      s.data = {
        resources: clean.valid,
        version_logs: [],
        announcement: validateAnnouncement(raw)
      }
      s.warnings = [...clean.errors]
      s.offline = true
    } else {
      const info = validateBoxInfo(raw)
      if (!info) throw new DataFileError('box 数据文件结构错误：缺少 app_name')
      backupWork('box')
      atomicWrite(workPath('box'), JSON.stringify(raw, null, 2))
      // v2.3.1：与远程同规则——缺字段用包内嵌入值补齐
      s.box = mergeBoxInfo(loadEmbeddedBox(), info)
      s.warnings = []
    }
    return true
  } catch (e) {
    s.warnings = [`恢复失败：${msg(e)}`]
    return false
  }
}
