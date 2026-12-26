// 平台可见页面（v2.5.0：Android 恢复内嵌浏览器与下载管理，6 页对齐桌面）
import type { Page } from './routes'

export type AppPlatform = 'desktop' | 'android' | 'harmony'

export const DESKTOP_PAGES: readonly Page[] = [
  'home',
  'library',
  'links',
  'browser',
  'downloads',
  'settings'
]

export const ANDROID_PAGES: readonly Page[] = [
  'home',
  'library',
  'links',
  'browser',
  'downloads',
  'settings'
]

export function visiblePages(platform: AppPlatform): Page[] {
  // v2.6.0：鸿蒙壳与 Android 同构（移动布局 6 页）
  return [...(platform === 'desktop' ? DESKTOP_PAGES : ANDROID_PAGES)]
}

export function isPageVisible(page: Page, platform: AppPlatform): boolean {
  return visiblePages(platform).includes(page)
}

/**
 * 是否移动布局（底部导航栏、无侧栏）。
 * v2.7.0：鸿蒙壳默认按手机布局，但鸿蒙 PC（2in1）壳注入 `__pboxHarmonyPc` 后走桌面布局
 * （侧栏 + 状态栏），否则 PC 包打开会是安卓样式。
 */
export function isMobileLayout(platform: AppPlatform, harmonyPc: boolean): boolean {
  return platform === 'android' || (platform === 'harmony' && !harmonyPc)
}
