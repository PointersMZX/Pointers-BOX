// 安卓平台实现（开发计划 D6）：Capacitor 插件承载原生能力
import { Capacitor, CapacitorHttp, registerPlugin } from '@capacitor/core'
import type { PluginListenerHandle } from '@capacitor/core'
import { Preferences } from '@capacitor/preferences'
import { REMOTE_URLS } from '../../../shared/types'
import type {
  AppConfig,
  DataSnapshot,
  DownloadEvent,
  RestoreTarget,
  UpdateCheckResult,
  UpdateEvent,
  UserLink
} from '../../../shared/types'
import {
  mergeBoxInfo,
  parseLooseJson,
  validateAnnouncement,
  validateBoxInfo,
  validateResources,
  validateVersionLogs
} from '../../../shared/validate'
import { openMuxed } from '../../../shared/mcx'
import { EMBEDDED_BOX } from '../../../shared/embeddedBox'
import { withCacheBust } from '../../../shared/refresh'
import { normalizeConfig } from '../../../shared/config'
import { isNewerVersion } from '../../../shared/semver'
import { parseReleaseJson, pickNewestRelease, type ReleaseInfo } from '../../../shared/updates'
import { UPDATE_CHANNEL_INFO } from '../../../shared/updateChannels'
import { sanitizeUserLinks } from '../../../shared/userLinks'
import { noRetryError, withRetry } from '../../../shared/retry'

const CONFIG_KEY = 'app-config'
const CACHE_KEY = 'data-cache'
const LINKS_KEY = 'user-links'
export const DEFAULT_ANDROID_DOWNLOAD_DIR = '/storage/emulated/0/Download'

function emptyResourceData(): { resources: never[]; version_logs: never[]; announcement: null } {
  return { resources: [], version_logs: [], announcement: null }
}

// v2.6.0：导出供 harmony 后端复用（鸿蒙壳为纯 Web 环境，数据构建逻辑与 Android 同构）
export { buildSnapshot, emptyResourceData }

// ═══════════════ 账号系统远程密钥件（v2.7.0，§6.6）═══════════════
// Android 侧：白名单 + 10s 超时 + 512KB 上限（防 SSRF/防超长响应）
import { FETCH_MAX_BYTES, FETCH_TIMEOUT, KEY_URL, VIP_URL } from '../../../shared/account'

function isAllowedKeyUrl(url: string): boolean {
  if (url === KEY_URL || url === VIP_URL) return true
  try {
    const u = new URL(url)
    return u.hostname === '127.0.0.1' || u.hostname === 'localhost'
  } catch {
    return false
  }
}

export async function androidFetchMuxed(url: string): Promise<{ text: string; ok: boolean }> {
  if (!isAllowedKeyUrl(url)) return { ok: false, text: '' }
  try {
    // v2.8.1：连接被重置时重试（服务器/移动网络会间歇性 ECONNRESET，无重试基本必败）
    const res = await withRetry(
      () =>
        CapacitorHttp.get({
          url,
          connectTimeout: FETCH_TIMEOUT,
          readTimeout: FETCH_TIMEOUT,
          responseType: 'text'
        }),
      { tries: 3 }
    )
    if (res.status < 200 || res.status >= 300) return { ok: false, text: '' }
    const data = typeof res.data === 'string' ? res.data : String(res.data ?? '')
    if (data.length > FETCH_MAX_BYTES) return { ok: false, text: '' }
    return { ok: true, text: data }
  } catch {
    return { ok: false, text: '' }
  }
}


async function fetchLooseJson(url: string): Promise<unknown> {
  // v2.8.1：连接被重置时重试（服务器/移动网络会间歇性 ECONNRESET）；HTTP 非 2xx 不重试
  return withRetry(async () => {
    const res = await CapacitorHttp.get({
      url,
      connectTimeout: 10_000,
      readTimeout: 10_000
    })
    if (res.status < 200 || res.status >= 300) throw noRetryError(`HTTP ${res.status}`)
    // CapacitorHttp 可能已自动解析 JSON，也可能返回文本
    // v2.4.0 MCX：.mcx 以纯文本（base64）回来时 openMuxed 自动识别/解密；服务器数据面只走 .mcx
    if (typeof res.data === 'string') return parseLooseJson(openMuxed(res.data))
    return res.data
  })
}

function buildSnapshot(raw: {
  resources: unknown
  announcement: unknown
  box: unknown
  versionLogs: unknown
}): DataSnapshot {
  const clean = validateResources(raw.resources)
  // v2.3.1：Android 端无 node 文件系统，box 缺字段/获取失败时用包内嵌入常量做字段级兜底
  const box = mergeBoxInfo(EMBEDDED_BOX, validateBoxInfo(raw.box))
  const versionLogs = validateVersionLogs(raw.versionLogs)
  return {
    data: {
      resources: clean.valid,
      version_logs: [],
      // v2.2.0：公告独立文件（announcement），不再从 resources 里读
      announcement: validateAnnouncement(raw.announcement)
    },
    box,
    versionLogs,
    offline: false,
    lastSync: Date.now(),
    warnings: clean.errors
  }
}

export async function androidGetData(force = false): Promise<DataSnapshot> {
  // v2.3.2：强刷（下拉刷新）带时间戳参数击穿静态托管缓存，保证拿到最新内容
  const url = (u: string): string => (force ? withCacheBust(u) : u)
  // v2.8.1：改为顺序拉取（每路自带重试）——并发 4 路 + 2 路密钥的突发请求会被服务器重置
  const results: PromiseSettledResult<unknown>[] = []
  for (const u of [
    REMOTE_URLS.resources,
    REMOTE_URLS.announcement,
    REMOTE_URLS.box,
    REMOTE_URLS.versionLogs
  ]) {
    try {
      results.push({ status: 'fulfilled', value: await fetchLooseJson(url(u)) })
    } catch (e) {
      results.push({ status: 'rejected', reason: e })
    }
  }
  const resources = results[0]
  const announcement = results[1]
  const box = results[2]
  const logs = results[3]

  if (resources && resources.status === 'fulfilled') {
    const snapshot = buildSnapshot({
      resources: resources.value,
      announcement:
        announcement && announcement.status === 'fulfilled' ? announcement.value : null,
      box: box && box.status === 'fulfilled' ? box.value : null,
      versionLogs: logs && logs.status === 'fulfilled' ? logs.value : null
    })
    try {
      await Preferences.set({ key: CACHE_KEY, value: JSON.stringify(snapshot) })
    } catch {
      // 缓存失败不影响展示
    }
    return snapshot
  }

  // 离线兜底：读取上次缓存（旧缓存可能缺字段，同样用嵌入值补齐）
  try {
    const { value } = await Preferences.get({ key: CACHE_KEY })
    if (value) {
      const cached = JSON.parse(value) as DataSnapshot
      return {
        ...cached,
        box: mergeBoxInfo(EMBEDDED_BOX, cached.box ?? null),
        offline: true,
        lastSync: cached.lastSync ?? null
      }
    }
  } catch {
    // 无缓存
  }
  const reason =
    resources && resources.status === 'rejected' ? String(resources.reason) : '网络不可用'
  return {
    data: emptyResourceData(),
    // v2.3.1：彻底离线（无缓存）时应用信息仍用包内嵌入值，不依赖网络
    box: EMBEDDED_BOX,
    versionLogs: [],
    offline: true,
    lastSync: null,
    warnings: [`资源数据获取失败：${reason}`]
  }
}

export async function androidGetConfig(): Promise<AppConfig> {
  const { value } = await Preferences.get({ key: CONFIG_KEY })
  let raw: unknown = null
  if (value) {
    try {
      raw = JSON.parse(value)
    } catch {
      raw = null
    }
  }
  // v2.6.0：无存档 = 全新安装 → 首启引导待完成
  const config = normalizeConfig(raw, DEFAULT_ANDROID_DOWNLOAD_DIR)
  if (!value) config.onboarded = false
  return config
}

export async function androidSetConfig(patch: Partial<AppConfig>): Promise<AppConfig> {
  const next = { ...(await androidGetConfig()), ...patch }
  await Preferences.set({ key: CONFIG_KEY, value: JSON.stringify(next) })
  return next
}

// 用户自建资源链接（v2.2.0）：存 Preferences，与桌面端同构
export async function androidGetUserLinks(): Promise<UserLink[]> {
  try {
    const { value } = await Preferences.get({ key: LINKS_KEY })
    if (!value) return []
    return sanitizeUserLinks(JSON.parse(value))
  } catch {
    return []
  }
}

export async function androidSetUserLinks(links: unknown): Promise<UserLink[]> {
  const next = sanitizeUserLinks(links)
  await Preferences.set({ key: LINKS_KEY, value: JSON.stringify(next) })
  return next
}

// 文件导入/导出依赖系统文件选择器，Android 端暂不支持（返回 null，UI 隐藏按钮）
export async function androidImportUserLinks(): Promise<{ added: number; skipped: number } | null> {
  return null
}

export async function androidExportUserLinks(): Promise<string | null> {
  return null
}

// 系统浏览器打开（逃生门：设置选系统模式 / 内置浏览器内"用系统打开"）
export async function androidOpenExternal(url: string): Promise<void> {
  await SystemBrowserNative.openExternal({ url })
}

// ── v2.5.0：内嵌浏览器恢复（android/.../InAppBrowserActivity.java + InAppBrowserPlugin.java）──
interface AndroidDownloadEventPayload {
  event: {
    type: 'started' | 'progress' | 'done'
    id: number
    filename: string
    received: number
    total: number
    state: '' | 'completed' | 'interrupted' | 'cancelled'
    path: string
  }
}

interface InAppBrowserNativeInterface {
  open(options: { url: string; resetSession?: boolean }): Promise<void>
  resetSession(): Promise<void>
  openSystemDownloads(): Promise<void>
  pickDownloadDir(): Promise<{ dir: string } | null>
  resetDownloadDir(): Promise<{ dir: string }>
  getDownloadDir(): Promise<{ dir: string; custom: boolean }>
  openExternal(options: { url: string }): Promise<void>
  startDownloadWatch(): Promise<void>
  stopDownloadWatch(): Promise<void>
  cancelDownload(options: { id: number }): Promise<{ ok: boolean }>
  addListener(
    eventName: 'downloadEvent',
    listenerFunc: (payload: AndroidDownloadEventPayload) => void
  ): Promise<PluginListenerHandle> & PluginListenerHandle
}

const InAppBrowserNative = registerPlugin<InAppBrowserNativeInterface>('InAppBrowser')

/**
 * 按配置分流打开链接：内置 → 原生 InAppBrowserActivity（WebView+下载接管）；
 * 系统 → ACTION_VIEW。读取最新配置（不信任调用方传快照）。
 */
export async function androidOpenClaim(url: string, androidBrowser: string): Promise<void> {
  if (androidBrowser === 'system') {
    await SystemBrowserNative.openExternal({ url })
  } else {
    await InAppBrowserNative.open({ url })
  }
}

export async function androidResetSession(): Promise<void> {
  await InAppBrowserNative.resetSession()
}

export async function androidOpenSystemDownloads(): Promise<void> {
  await InAppBrowserNative.openSystemDownloads()
}

/**
 * 选择下载目录（v2.8.2）：系统文件夹选择器（SAF tree，持久授权），选完写进配置并返回显示名；
 * 取消返回 null。选中的 tree URI 由原生侧保存（DownloadDirStore），下载时自动写入该目录。
 */
export async function androidPickDownloadDir(): Promise<string | null> {
  try {
    const res = await InAppBrowserNative.pickDownloadDir()
    if (!res || !res.dir) return null
    await androidSetConfig({ downloadDir: res.dir })
    return res.dir
  } catch {
    return null
  }
}

/** 恢复默认下载目录（系统公共「下载」） */
export async function androidResetDownloadDir(): Promise<string> {
  try {
    const res = await InAppBrowserNative.resetDownloadDir()
    const dir = res && res.dir ? res.dir : DEFAULT_ANDROID_DOWNLOAD_DIR
    await androidSetConfig({ downloadDir: dir })
    return dir
  } catch {
    return DEFAULT_ANDROID_DOWNLOAD_DIR
  }
}

export async function androidCancelDownload(id: number): Promise<boolean> {
  try {
    const res = await InAppBrowserNative.cancelDownload({ id })
    return res.ok
  } catch {
    return false
  }
}

/**
 * Android 下载事件桥：原生 DownloadTracker（started/progress/done+state，全带系统 id）
 * → 映射为与桌面 Electron 'download:event' 同构的 DownloadEvent，渲染层 store 无感。
 * DownloadManager 无暂停/恢复能力 → paused 恒 false，pause/resume 由 backend 层拒绝。
 */
export function androidOnDownloadEvent(cb: (e: DownloadEvent) => void): () => void {
  let handle: PluginListenerHandle | null = null
  let active = true
  InAppBrowserNative.startDownloadWatch().catch(() => {})
  InAppBrowserNative.addListener('downloadEvent', (payload) => {
    if (!active) return
    const data = payload?.event
    if (!data) return
    const total = data.total >= 0 ? data.total : 0
    const base = {
      id: String(data.id),
      filename: data.filename,
      path: data.path ?? '',
      received: data.received ?? 0,
      total,
      percent: total > 0 ? Math.min((data.received ?? 0) / total * 100, 100) : 0,
      bytesPerSecond: 0,
      paused: false,
      source: 'browser' as const
    }
    if (data.type === 'started') cb({ type: 'started', task: base })
    else if (data.type === 'progress') cb({ type: 'progress', task: base })
    else if (data.type === 'done' && data.state) {
      cb({ type: 'done', id: String(data.id), state: data.state })
    }
  })
    .then((h) => {
      if (active) handle = h
      else void h.remove()
    })
    .catch(() => {})
  return () => {
    active = false
    if (handle) void handle.remove()
    InAppBrowserNative.stopDownloadWatch().catch(() => {})
  }
}

// 安卓原生插件桥（android/app/src/main/java/cc/pointers/box/SystemBrowserPlugin.java）
interface SystemBrowserNativeInterface {
  openExternal(options: { url: string }): Promise<void>
}

const SystemBrowserNative = registerPlugin<SystemBrowserNativeInterface>('SystemBrowser')

// v2.4.0 分享功能：原生 Share 插件（android/.../SharePlugin.java）——
// 系统分享面板（ACTION_SEND）；无分享目标/拉起失败时原生侧已回落系统剪贴板
interface ShareNativeInterface {
  share(options: { text: string }): Promise<{ mode: 'shared' | 'copied' }>
  copyText(options: { text: string }): Promise<void>
}

const ShareNative = registerPlugin<ShareNativeInterface>('Share')

/** v2.4.0：安卓剪贴板复制（走原生系统剪贴板，避免 WebView clipboard API 的权限/secure context 问题） */
export async function androidCopyText(text: string): Promise<void> {
  await ShareNative.copyText({ text })
}

/**
 * v2.4.0：安卓原生分享。
 * 返回 'shared'=系统分享面板已拉起；'copied'=无分享目标或异常，已复制系统剪贴板（调用方给「已复制」反馈）。
 */
export async function androidShareText(text: string): Promise<'shared' | 'copied'> {
  try {
    const res = await ShareNative.share({ text })
    return res.mode === 'shared' ? 'shared' : 'copied'
  } catch {
    try {
      await ShareNative.copyText({ text })
    } catch {
      // 原生插件缺失（纯 web 环境）时的最后兜底
      try {
        await navigator.clipboard.writeText(text)
      } catch {
        /* 兜底全部失败：静默，UI 侧按已复制处理 */
      }
    }
    return 'copied'
  }
}

export function androidOnUpdateEvent(cb: (e: UpdateEvent) => void): () => void {
  void cb
  return () => {}
}

export function androidOnNavigate(cb: (page: string) => void): () => void {
  void cb
  return () => {}
}

export function androidRestoreData(_target: RestoreTarget): Promise<boolean> {
  void _target
  return Promise.resolve(false)
}

// v2.1.0：真实检查更新（v2.6.0：检测渠道固定 GitHub；更新类型 stable/test）
export async function androidCheckUpdate(): Promise<UpdateCheckResult> {
  const current = ANDROID_APP_VERSION
  try {
    const cfg = await androidGetConfig()
    const info = UPDATE_CHANNEL_INFO['github']
    const type = cfg.updateType === 'test' ? 'test' : 'stable'
    let release: ReleaseInfo | null = null
    if (type === 'test') {
      // 测试版 = 正式版 + Pre 都接受，取版本号最高的一个
      const listRes = await CapacitorHttp.get({
        url: 'https://api.github.com/repos/PointersMZX/Pointers-BOX/releases?per_page=100',
        headers: info.headers,
        connectTimeout: 10_000,
        readTimeout: 10_000
      })
      const status = listRes.status ?? 0
      if (status === 403 || status === 401) {
        return { current, latest: null, hasUpdate: false, error: '接口访问受限（限流），请稍后再试' }
      }
      if (status < 200 || status >= 300) {
        return { current, latest: null, hasUpdate: false, error: `HTTP ${status}` }
      }
      let data: unknown = listRes.data
      if (typeof data === 'string') {
        try {
          data = JSON.parse(data)
        } catch {
          data = null
        }
      }
      release = pickNewestRelease(data)
      if (!release) {
        return { current, latest: null, hasUpdate: false, error: 'Release 列表为空' }
      }
    } else {
      const res = await CapacitorHttp.get({
        url: info.releaseApi!,
        headers: info.headers,
        connectTimeout: 10_000,
        readTimeout: 10_000
      })
      const status = res.status ?? 0
      if (status === 403 || status === 401) {
        return { current, latest: null, hasUpdate: false, error: '接口访问受限（限流），请稍后再试' }
      }
      if (status < 200 || status >= 300) {
        return { current, latest: null, hasUpdate: false, error: `HTTP ${status}` }
      }
      const text = typeof res.data === 'string' ? res.data : JSON.stringify(res.data)
      release = parseReleaseJson(text)
      if (!release) {
        return { current, latest: null, hasUpdate: false, error: 'Release 数据缺少 tag_name' }
      }
    }
    return {
      current,
      latest: release.tagName,
      hasUpdate: isNewerVersion(release.tagName, current),
      releaseUrl: release.htmlUrl ?? info.releasePage,
      releaseNotes: release.notes?.slice(0, 600)
    }
  } catch (e) {
    return { current, latest: null, hasUpdate: false, error: e instanceof Error ? e.message : String(e) }
  }
}

/** Android 应用版本（与 android/app/build.gradle versionName 同步维护） */
export const ANDROID_APP_VERSION = '2.8.0'

export function isAndroidNative(): boolean {
  return Capacitor.isNativePlatform()
}
