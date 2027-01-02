// 平台适配层（开发计划 D6）：renderer 只依赖本模块；桌面实现转发 window.api，Android 实现走 Capacitor
import { Capacitor } from '@capacitor/core'
import type { PBoxApi, Resource } from '../../../shared/types'
import { isPage, type Page } from '../../../shared/routes'
import type { AppPlatform } from '../../../shared/platformPages'
import { UPDATE_CHANNEL_INFO } from '../../../shared/updateChannels'
import { buildShareText } from '../../../shared/share'
import { useBrowserStore } from '../store/browserStore'
import { useUiStore } from '../store/uiStore'
import { pickImageDataUrl } from '../utils/pickImage'
import {
  ANDROID_APP_VERSION,
  androidCancelDownload,
  androidCheckUpdate,
  androidCopyText,
  androidGetData,
  androidGetConfig,
  androidGetUserLinks,
  androidImportUserLinks,
  androidOnDownloadEvent,
  androidOnNavigate,
  androidOnUpdateEvent,
  androidOpenClaim,
  androidOpenExternal,
  androidOpenSystemDownloads,
  androidPickDownloadDir,
  androidResetDownloadDir,
  androidResetSession,
  androidRestoreData,
  androidSetConfig,
  androidSetUserLinks,
  androidShareText,
  androidExportUserLinks,
  androidFetchMuxed
} from './capacitor'
import {
  HARMONY_APP_VERSION,
  harmonyCheckUpdate,
  harmonyCopyText,
  harmonyGetData,
  harmonyGetConfig,
  harmonyGetUserLinks,
  harmonyOnDownloadEvent,
  harmonyOnNavigate,
  harmonyOnUpdateEvent,
  harmonyRestoreData,
  harmonySetConfig,
  harmonySetUserLinks,
  harmonyFetchMuxed
} from './harmony'

export { DEFAULT_ANDROID_DOWNLOAD_DIR } from './capacitor'

export function currentPlatform(): AppPlatform {
  // v2.6.0：桌面 Electron preload 注入 window.api 优先
  if (typeof window !== 'undefined' && window.api) return 'desktop'
  // v2.6.0：鸿蒙壳在页面加载前注入 window.__pboxHarmony（ArkWeb javaScriptOnDocumentStart）
  if (typeof window !== 'undefined' && (window as { __pboxHarmony?: boolean }).__pboxHarmony) {
    return 'harmony'
  }
  return Capacitor.isNativePlatform() ? 'android' : 'desktop'
}

export function castPage(v: string): Page | null {
  return isPage(v) ? v : null
}

// PBoxApi + 领取跳转 + 平台绑定分享（v2.4.0）；桌面端领取=切换到内置浏览器页，Android=系统浏览器拉起（v2.3.0）
export interface AppBackend extends PBoxApi {
  /** 恢复默认下载目录（v2.8.2；安卓：系统公共「下载」目录；桌面/鸿蒙不支持返回 null） */
  resetDownloadDir(): Promise<string | null>
  openClaim(url: string): Promise<void>
  /**
   * v2.4.0 平台绑定分享：生成「平台分享页」链接文本（不含资源真实链接）。
   * 返回 'shared'=安卓系统分享面板已拉起（无需 toast）；'copied'=已复制剪贴板（桌面恒为此；
   * 安卓无分享目标/失败时为兜底复制），调用方据此给「已复制」反馈。
   */
  shareResource(resource: Resource): Promise<'shared' | 'copied'>
}

function createDesktopBackend(api: PBoxApi): AppBackend {
  return {
    ...api,
    resetDownloadDir: () => Promise.resolve(null),
    openClaim: async (url) => {
      useBrowserStore.getState().navigateTo(url)
      useUiStore.getState().setPage('browser')
    },
    // v2.4.0：桌面端分享=复制平台分享文本到系统剪贴板（主进程 clipboard，clipboard:copy IPC）
    shareResource: async (resource) => {
      await api.copyText(buildShareText(resource))
      return 'copied'
    }
  }
}

function createAndroidBackend(): AppBackend {
  return {
    // v2.6.0：宿主 OS 标识（Android 无桌面 OS 概念，恒 'android'；消费点按 === 'win32' 分支）
    platform: 'android',
    getAppVersion: () => Promise.resolve(ANDROID_APP_VERSION),
    // 导出/导入为桌面端功能；下载历史记录在系统 DownloadManager（App 内历史卡 Android 隐藏）
    exportConfig: () => Promise.resolve(null),
    importConfig: () => Promise.resolve(null),
    listDownloadHistory: () => Promise.resolve([]),
    clearDownloadHistory: () => Promise.resolve(),
    getData: () => androidGetData(false),
    refreshData: (force?: boolean) => androidGetData(Boolean(force)),
    restoreData: (target) => androidRestoreData(target),
    getUserLinks: () => androidGetUserLinks(),
    setUserLinks: (links) => androidSetUserLinks(links),
    importUserLinks: () => androidImportUserLinks(),
    exportUserLinks: () => androidExportUserLinks(),
    getConfig: () => androidGetConfig(),
    setConfig: (patch) => androidSetConfig(patch),
    // v2.8.2：安卓可选下载目录（系统文件夹选择器 SAF tree，持久授权）；"打开文件夹"=自选目录或系统下载记录
    chooseDownloadDir: () => androidPickDownloadDir(),
    resetDownloadDir: () => androidResetDownloadDir(),
    hasActiveDownloads: () => Promise.resolve(false),
    // v2.8.1：安卓头像选择 = 隐藏 file input 拉起系统图片选择器（无需存储权限），缩到 256px 转 dataURL
    pickAvatar: () => pickImageDataUrl(),
    openPath: async () => {
      await androidOpenSystemDownloads().catch(() => {})
      return false
    },
    // v2.5.0：下载真恢复——事件（真进度）与取消接原生桥；暂停/恢复 DownloadManager 不支持，拒绝即可（UI 已隐藏）
    cancelDownload: (id) => androidCancelDownload(Number(id)),
    pauseDownload: () => Promise.resolve(false),
    resumeDownload: () => Promise.resolve(false),
    // v2.5.0：内嵌浏览器恢复，会话重置接原生
    resetBrowserSession: () => androidResetSession(),
    checkUpdate: () => androidCheckUpdate(),
    // v2.1.0：Android 更新 = 打开所选渠道的 Release 页（APK 走 CI 构建；渠道固定 GitHub，v2.6.0）
    downloadUpdate: async () => {
      const cfg = await androidGetConfig()
      const page = UPDATE_CHANNEL_INFO.github.releasePage
      await androidOpenExternal(page)
    },
    installUpdate: () => Promise.resolve(),
    onNavigate: (cb) => androidOnNavigate(cb),
    // v2.5.0：下载事件真桥（started/progress/done → 渲染层 DownloadTask）
    onDownloadEvent: (cb) => androidOnDownloadEvent(cb),
    onUpdateEvent: (cb) => androidOnUpdateEvent(cb),
    // v2.5.0：按设置分流——内置 → 原生 InAppBrowserActivity；系统 → ACTION_VIEW
    openClaim: async (url) => {
      const cfg = await androidGetConfig()
      await androidOpenClaim(url, cfg.androidBrowser)
    },
    // v2.4.0：分享=原生 Share 插件系统分享面板（回落复制由原生侧决定返回 mode）
    copyText: (text) => androidCopyText(text),
    shareResource: (resource) => androidShareText(buildShareText(resource)),
    // v2.7.0 账号系统：远程密钥件（白名单/超时/上限）
    fetchMuxed: (url) => androidFetchMuxed(url)
  }
}

/**
 * 鸿蒙壳后端（v2.6.0 Phase 3，纯 Web 模式）：
 * ArkWeb 承载渲染层，数据 = 原生 fetch 直连服务器 .mcx；配置/链接 = localStorage。
 * 原生桥（Preferences/系统分享/下载接管）为后续增量，本版以 Web API 全量兜底。
 * openClaim = window.open（壳的 onWindowOpen 将其引导回当前 ArkWeb 导航）。
 */
function createHarmonyBackend(): AppBackend {
  return {
    platform: 'harmony',
    getAppVersion: () => Promise.resolve(HARMONY_APP_VERSION),
    // 导出/导入与下载历史为桌面端功能；鸿蒙端暂返回空实现
    exportConfig: () => Promise.resolve(null),
    importConfig: () => Promise.resolve(null),
    listDownloadHistory: () => Promise.resolve([]),
    clearDownloadHistory: () => Promise.resolve(),
    getData: () => harmonyGetData(false),
    refreshData: (force?: boolean) => harmonyGetData(Boolean(force)),
    restoreData: (target) => harmonyRestoreData(target),
    getUserLinks: () => harmonyGetUserLinks(),
    setUserLinks: (links) => harmonySetUserLinks(links),
    importUserLinks: () => Promise.resolve(null),
    exportUserLinks: () => Promise.resolve(null),
    getConfig: () => harmonyGetConfig(),
    setConfig: (patch) => harmonySetConfig(patch),
    chooseDownloadDir: () => Promise.resolve(null),
    resetDownloadDir: () => Promise.resolve(null),
    hasActiveDownloads: () => Promise.resolve(false),
    // v2.8.1：鸿蒙头像选择同安卓（隐藏 file input 拉起系统图片选择器）
    pickAvatar: () => pickImageDataUrl(),
    openPath: () => Promise.resolve(false),
    cancelDownload: () => Promise.resolve(false),
    pauseDownload: () => Promise.resolve(false),
    resumeDownload: () => Promise.resolve(false),
    resetBrowserSession: () => Promise.resolve(),
    checkUpdate: () => harmonyCheckUpdate(),
    // 鸿蒙端更新 = 打开 Release 页（壳 onWindowOpen 引导系统浏览器）
    downloadUpdate: async () => {
      const cfg = await harmonyGetConfig()
      const page = UPDATE_CHANNEL_INFO.github.releasePage
      window.open(page, '_blank')
    },
    installUpdate: () => Promise.resolve(),
    onNavigate: (cb) => harmonyOnNavigate(cb),
    onDownloadEvent: (cb) => harmonyOnDownloadEvent(cb),
    onUpdateEvent: (cb) => harmonyOnUpdateEvent(cb),
    // 壳内纯 Web 模式：window.open 外跳（壳侧负责引导系统浏览器）
    openClaim: async (url) => {
      window.open(url, '_blank')
    },
    copyText: (text) => harmonyCopyText(text),
    shareResource: async (resource) => {
      await harmonyCopyText(buildShareText(resource))
      return 'copied'
    },
    // v2.7.0 账号系统：远程密钥件（白名单/超时/上限；CORS 受限时回落缓存）
    fetchMuxed: (url) => harmonyFetchMuxed(url)
  }
}

function detectBackend(): AppBackend {
  if (typeof window !== 'undefined' && window.api) return createDesktopBackend(window.api)
  if (
    typeof window !== 'undefined' &&
    (window as { __pboxHarmony?: boolean }).__pboxHarmony
  ) {
    return createHarmonyBackend()
  }
  return createAndroidBackend()
}

export const backend: AppBackend = detectBackend()

export async function openClaim(url: string): Promise<void> {
  await backend.openClaim(url)
}

/** v2.4.0 平台绑定分享（双端统一入口，弹窗「分享」按钮调用） */
export function shareResource(resource: Resource): Promise<'shared' | 'copied'> {
  return backend.shareResource(resource)
}
