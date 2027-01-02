// 鸿蒙壳平台实现（v2.6.0 Phase 3）：ArkWeb 壳以纯 Web 模式承载渲染层，
// 数据链路 = 原生 fetch 直连服务器 .mcx（与 Android 的 CapacitorHttp 版同构）。
// 原生桥（Preferences/剪贴板/分享/下载）为后续增量；本文件先以 localStorage + Web API 全量兜底。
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
import { buildSnapshot, emptyResourceData } from './capacitor'

const CONFIG_KEY = 'pbox-harmony-config'
const CACHE_KEY = 'pbox-harmony-data-cache'
const LINKS_KEY = 'pbox-harmony-user-links'
// 鸿蒙侧下载目录为展示值（下载能力为后续原生桥增量）
const DEFAULT_HARMONY_DOWNLOAD_DIR = '/storage/emulated/0/Download'
/** 鸿蒙壳版本（与 harmony/AppScope/app.json5 versionName 同步维护） */
export const HARMONY_APP_VERSION = '2.8.0'

function lsGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function lsSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // 存储失败不影响主流程
  }
}

// ArkWeb 壳注入的原生数据桥（Index.ets javaScriptProxy）：resource:// 页面
// origin 为 null，直接 fetch 远程数据会被 CORS 拦截，桥走原生 http 无此限制。
type BridgeFetch = (url: string, headersJson: string) => Promise<unknown>

function getNativeBridge(): BridgeFetch | null {
  const w = window as unknown as { __pboxNative?: { fetchText?: BridgeFetch } }
  return w.__pboxNative?.fetchText ?? null
}

async function fetchLooseWeb(url: string): Promise<unknown> {
  // v2.8.1：连接被重置时重试（服务器/移动网络会间歇性 ECONNRESET）；HTTP 非 2xx 不重试
  return withRetry(() => fetchLooseWebOnce(url))
}

async function fetchLooseWebOnce(url: string): Promise<unknown> {
  const bridge = getNativeBridge()
  let text: string
  if (bridge) {
    console.log(`[pbox-harmony] 桥拉取 ${url}`)
    // 硬超时兜底：NetworkKit 自身超时在个别环境（模拟器 NAT）不可靠，防 UI 永久挂起
    const t = await Promise.race([
      bridge(url, ''),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('原生桥 90s 超时')), 90_000)
      )
    ])
    if (typeof t !== 'string') {
      console.warn(`[pbox-harmony] 桥返回非字符串（Promise 透传可能不支持）: ${typeof t}`)
      throw new Error('原生数据桥不可用')
    }
    text = t
    console.log(`[pbox-harmony] 桥返回 ${text.length} 字节`)
  } else {
    console.warn('[pbox-harmony] window.__pboxNative 不存在，回退 fetch（将受 CORS 限制）')
    const res = await fetch(url, { cache: 'no-cache' })
    if (res.status < 200 || res.status >= 300) throw noRetryError(`HTTP ${res.status}`)
    text = await res.text()
  }
  // .mcx 以纯文本（base64）回来时 openMuxed 自动识别/解密
  const parsed = parseLooseJson(openMuxed(text))
  console.log(`[pbox-harmony] 解析完成 ${url} → ${parsed instanceof Array ? `${parsed.length} 条` : typeof parsed}`)
  return parsed
}

export async function harmonyGetData(force = false): Promise<DataSnapshot> {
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
      results.push({ status: 'fulfilled', value: await fetchLooseWeb(url(u)) })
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
    lsSet(CACHE_KEY, JSON.stringify(snapshot))
    return snapshot
  }

  // 离线兜底：localStorage 缓存（同 Android 的 Preferences 模式）
  const cachedRaw = lsGet(CACHE_KEY)
  if (cachedRaw) {
    try {
      const cached = JSON.parse(cachedRaw) as DataSnapshot
      return {
        ...cached,
        box: mergeBoxInfo(EMBEDDED_BOX, cached.box ?? null),
        offline: true,
        lastSync: cached.lastSync ?? null
      }
    } catch {
      // 缓存损坏按无缓存处理
    }
  }
  const reason =
    resources && resources.status === 'rejected' ? String(resources.reason) : '网络不可用'
  return {
    data: emptyResourceData(),
    box: EMBEDDED_BOX,
    versionLogs: [],
    offline: true,
    lastSync: null,
    warnings: [`资源数据获取失败：${reason}`]
  }
}

export async function harmonyGetConfig(): Promise<AppConfig> {
  const raw = lsGet(CONFIG_KEY)
  let parsed: unknown = null
  if (raw) {
    try {
      parsed = JSON.parse(raw)
    } catch {
      parsed = null
    }
  }
  // v2.6.0：无存档 = 全新安装 → 首启引导待完成
  const config = normalizeConfig(parsed, DEFAULT_HARMONY_DOWNLOAD_DIR)
  if (!parsed) config.onboarded = false
  return config
}

export async function harmonySetConfig(patch: Partial<AppConfig>): Promise<AppConfig> {
  const next = { ...(await harmonyGetConfig()), ...patch }
  lsSet(CONFIG_KEY, JSON.stringify(next))
  return next
}

export async function harmonyGetUserLinks(): Promise<UserLink[]> {
  const raw = lsGet(LINKS_KEY)
  if (!raw) return []
  try {
    return sanitizeUserLinks(JSON.parse(raw))
  } catch {
    return []
  }
}

export async function harmonySetUserLinks(links: unknown): Promise<UserLink[]> {
  const next = sanitizeUserLinks(links)
  lsSet(LINKS_KEY, JSON.stringify(next))
  return next
}

/** 剪贴板（Web Clipboard API；ArkWeb 支持 navigator.clipboard） */
export async function harmonyCopyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    // 剪贴板失败静默（调用方有 toast 反馈链路）
  }
}

/**
 * 检查更新（原生 fetch 版，逻辑与 androidCheckUpdate 同构）：
 * 鸿蒙端更新 = 打开 GitHub Release 页手动下载 HAP/APK（壳内自动更新为后续增量）
 * v2.6.0：检测渠道固定 GitHub；更新类型 stable/test（test = 正式版 + Pre 取最高）
 */
export async function harmonyCheckUpdate(): Promise<UpdateCheckResult> {
  const current = HARMONY_APP_VERSION
  try {
    const cfg = await harmonyGetConfig()
    const info = UPDATE_CHANNEL_INFO['github']
    const type = cfg.updateType === 'test' ? 'test' : 'stable'
    const url = type === 'test'
      ? 'https://api.github.com/repos/PointersMZX/Pointers-BOX/releases?per_page=100'
      : info.releaseApi!
    const bridge = getNativeBridge()
    let status: number
    let text: string
    if (bridge) {
      // 原生数据桥：无 CORS 限制；桥内非 2xx 直接抛错
      text = await bridge(url, JSON.stringify(info.headers)) as string
      status = 200
    } else {
      const res = await fetch(url, { headers: info.headers, signal: AbortSignal.timeout(10_000) })
      status = res.status
      if (status === 403 || status === 401) {
        return { current, latest: null, hasUpdate: false, error: '接口访问受限（限流），请稍后再试' }
      }
      if (status < 200 || status >= 300) {
        return { current, latest: null, hasUpdate: false, error: `HTTP ${status}` }
      }
      text = await res.text()
    }
    let release: ReleaseInfo | null = null
    if (type === 'test') {
      let data: unknown
      try {
        data = JSON.parse(text)
      } catch {
        data = null
      }
      release = pickNewestRelease(data)
      if (!release) {
        return { current, latest: null, hasUpdate: false, error: 'Release 列表为空' }
      }
    } else {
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

export function harmonyOnUpdateEvent(cb: (e: UpdateEvent) => void): () => void {
  void cb
  return () => {}
}

export function harmonyOnNavigate(cb: (page: string) => void): () => void {
  void cb
  return () => {}
}

export function harmonyOnDownloadEvent(cb: (e: DownloadEvent) => void): () => void {
  void cb
  return () => {}
}

export function harmonyRestoreData(_target: RestoreTarget): Promise<boolean> {
  void _target
  return Promise.resolve(false)
}

// ═══════════════ 账号系统远程密钥件（v2.7.0，§6.6 尽力而为）═══════════════
// 鸿蒙壳纯 Web 环境：白名单 + 超时 + 上限（走原生桥或 fetch 兜底；CORS 受限时返回 ok:false 回落缓存）
import { FETCH_MAX_BYTES, FETCH_TIMEOUT, KEY_URL, VIP_URL } from '../../../shared/account'

function harmonyIsAllowedKeyUrl(url: string): boolean {
  if (url === KEY_URL || url === VIP_URL) return true
  try {
    const u = new URL(url)
    return u.hostname === '127.0.0.1' || u.hostname === 'localhost'
  } catch {
    return false
  }
}

export async function harmonyFetchMuxed(url: string): Promise<{ text: string; ok: boolean }> {
  if (!harmonyIsAllowedKeyUrl(url)) return { ok: false, text: '' }
  try {
    const win = window as unknown as {
      __pboxNative?: {
        fetchText?: (u: string) => Promise<string>
      }
    }
    let text = ''
    if (win.__pboxNative && typeof win.__pboxNative.fetchText === 'function') {
      text = await withRetry(() => win.__pboxNative!.fetchText!(url), { tries: 3 })
    } else {
      text = await withRetry(
        async () => {
          const ctrl = new AbortController()
          const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT)
          try {
            const res = await fetch(url, { cache: 'no-cache', signal: ctrl.signal })
            if (res.status < 200 || res.status >= 300) throw noRetryError(`HTTP ${res.status}`)
            return res.text()
          } finally {
            clearTimeout(timer)
          }
        },
        { tries: 3 }
      )
    }
    if (text.length > FETCH_MAX_BYTES) return { ok: false, text: '' }
    return { ok: true, text }
  } catch {
    return { ok: false, text: '' }
  }
}
