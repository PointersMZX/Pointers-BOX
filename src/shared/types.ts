// ── 领域类型（PRD 附录 JSON 模板） ─────────────────────────────

/** 分享项：一个资源可包含多个不同用途的分享（本体/补丁/汉化等），每项有名称与链接 */
export interface ShareItem {
  name: string
  url: string
}

export interface Resource {
  id: number | string
  name: string
  introduction: string
  release_date?: string
  last_modified?: string
  category: string
  /** 兼容旧格式：纯链接列表（与 shares 二选一，两者都有时优先 shares） */
  links: string[]
  /** v2.0.0 新格式：多分享项（本体/补丁等），含名称与链接 */
  shares?: ShareItem[]
}

export interface Announcement {
  date: string
  content: string
}

/** 版本日志（boxbbgxrz.json，独立文件；新→旧排列） */
export interface VersionLog {
  version: string
  log: string
}

export interface ResourceData {
  resources: Resource[]
  version_logs: VersionLog[]
  announcement: Announcement | null
}

export interface BoxInfo {
  app_name: string
  app_introduction: string
  general_key?: string
  developer: string
  community_qq: string
  copyright: string
}

// ── 用户自建资源链接（v2.2.0：仅存本地，不参与服务器数据） ─────

export interface UserLink {
  id: string
  /** 链接名称（必填，≤100 字） */
  name: string
  /** 链接地址（必填，http/https，≤2048 字符） */
  url: string
  /** 备注（可选，≤500 字） */
  remark: string
  createdAt: number
}

// ── 用户模式（本地用户，v2.6.0 草稿第 8 条：数据本地存储，设置-用户设置调整） ─────
/** 本地用户信息（全部本地存储，不参与服务器数据） */
export interface LocalUser {
  /** 本地唯一 id（初始化时生成，用于本地识别） */
  userId?: string
  /** 用户名（设置-用户设置可调整，用户名旁边展示状态） */
  username?: string
  /** 头像（自行上传本地文件，存本地路径） */
  avatar?: string
  /** 个性签名（设置-用户设置可调整） */
  signature?: string
  /** 状态（用户名旁边展示） */
  status?: string
}

// ── 配置 ─────────────────────────────────────────────────────

/** 更新渠道（v2.6.0）：关闭 Gitee / 蓝奏云（单文件 100MB 上限）；保留 GitHub 全球官方 + 网盘手动下载渠道 */
export type UpdateChannel = 'github' | 'netdisk'

/** 更新类型（v2.6.0）：stable 稳定版（官方最新正式版）/ test 测试版（GitHub 的 Pre 版本） */
export type UpdateType = 'stable' | 'test'

// v2.5.0：恢复内嵌浏览器——'builtin'（原生 InAppBrowserActivity）/ 'system'（系统浏览器），
// 设置页可选；默认 builtin（v2.3.0~v2.4.x 存档中的 'system' 保留）
export type AndroidBrowserChoice = 'builtin' | 'system'

/** 主页卡片布局（v2.2.0）：堆叠（全部叠起不分层）/ 紧凑（每行2个）/ 宽展（每行1个全展开） */
export type HomeLayout = 'stacked' | 'compact' | 'wide'

export interface AppConfig {
  downloadDir: string
  /** Android 链接打开方式（v2.5.0）：内置浏览器 / 系统浏览器，默认内置 */
  androidBrowser: AndroidBrowserChoice
  /** 外观主题（v2.7.0 M3E）：浅色 / 深色（纯白/纯黑基底 + 可自定义强调色） */
  theme: import('./theme').ThemeKey
  /** 强调色（v2.7.0 M3E：两主题均可自定义）#rrggbb */
  accent: string
  /** 收藏的资源 id（本地，字符串化；v2.0.0） */
  favorites: string[]
  /** 保留下载历史（默认关闭，与 PRD 4.3 默认约定共存；v2.0.0） */
  keepDownloadHistory: boolean
  /** 更新渠道（v2.6.0：固定 GitHub 全球官方，Gitee/蓝奏云已关闭） */
  updateChannel: UpdateChannel
  /** 更新类型（v2.6.0）：stable 稳定版 / test 测试版（GitHub Pre），默认 stable */
  updateType?: UpdateType
  /** 自动检测更新（v2.6.0）：启用后每次启动约 5 秒后自动检测版本（TTL 缓存，不打扰用户）；默认关闭 */
  autoCheckUpdate?: boolean
  /** 后台标签闲置休眠分钟数（v2.1.0）：0 = 永不休眠 */
  tabSleepMinutes: number
  /** 主页卡片布局（v2.2.0）：堆叠/紧凑/宽展，默认紧凑 */
  homeLayout: HomeLayout
  /** 首启引导是否完成（v2.6.0）：旧配置迁移视为 true，仅全新安装为 false */
  onboarded: boolean
  /** 用户模式（v2.6.0 草稿第 8 条）：本地用户，数据全部本地存储；v2.7.0 起仅用于迁移到 accounts 首账号 */
  localUser: LocalUser
  /** 开发者模式（v2.6.0 草稿第 9 条）：v2.7.0 起仅用于迁移到末账号 perms.dev */
  devMode?: boolean

  // ── 账号系统（v2.7.0，Account-Offline 规范）──
  /** 全部账号（含未设密码的占位；空数组 = 首启引导触发条件，§7.2） */
  accounts?: import('./account').Account[]
  /** 冷启自动登入账号；退出登录清空（§3.2） */
  lastLogin?: string | null
  /** 登录页预填账号（§3.2：仅做预填，不做免密直入） */
  remembered?: string | null
  /** 远程密钥件本地缓存（§6.7：离线降级；拉取成功写入） */
  remoteCache?: import('./account').RemoteCache
}

// ── 下载历史（v2.0.0：默认关闭的开关，开启后记录已完成任务） ───

export interface DownloadHistoryEntry {
  id: string
  filename: string
  path: string
  total: number
  completedAt: number
}

// ── 下载 ─────────────────────────────────────────────────────

export type DownloadSource = 'browser' | 'update'

export interface DownloadTask {
  id: string
  filename: string
  path: string
  received: number
  total: number
  percent: number
  bytesPerSecond: number
  /** 任务是否处于暂停状态 */
  paused: boolean
  source: DownloadSource
}

export type DownloadEvent =
  | { type: 'started'; task: DownloadTask }
  | { type: 'progress'; task: DownloadTask }
  | { type: 'done'; id: string; state: 'completed' | 'interrupted' | 'cancelled' }

// ── 更新 ─────────────────────────────────────────────────────

export interface UpdateCheckResult {
  current: string
  latest: string | null
  hasUpdate: boolean
  releaseUrl?: string
  releaseNotes?: string
  error?: string
}

/** 更新下载方式（v2.1.0）：双渠道支持 */
export interface UpdateDownloadInfo {
  channel: UpdateChannel
  /** Gitee 渠道：Release 附件直链（含文件名与大小） */
  assetUrl?: string
  assetName?: string
  assetSize?: number
}

export type UpdateEvent =
  | { type: 'available'; version: string }
  | { type: 'not-available' }
  | { type: 'progress'; percent: number }
  | { type: 'downloaded' }
  | { type: 'error'; message: string }

// ── 数据快照 ─────────────────────────────────────────────────

export interface DataSnapshot {
  data: ResourceData
  box: BoxInfo | null
  /** 版本日志（boxbbgxrz.json，独立文件；新→旧） */
  versionLogs: VersionLog[]
  offline: boolean
  lastSync: number | null
  /** 校验/清洗/获取过程中产生的告警（已跳过的坏条目等） */
  warnings: string[]
}

// ── 远程数据源（PRD §6.1，以 URL 为准） ───────────────────────

// v2.4.0 MCX：数据文件换自有加密容器 .mcx（内容仍是 JSON 明文，shared/mcx.ts 自动识别解密）；
// 数据面全 .mcx（4 数据源 + 分享页均部署在 api 子域），不再兼容 .json
export const REMOTE_URLS = {
  /** 资源列表（v2.2.0：独立文件，顶层为资源数组；v2.4.0：迁 api 子域） */
  resources: 'https://api.pointers-box.cc.cd/box/resources.mcx',
  /** 公告（v2.2.0：独立文件，顶层为 { date, content }；v2.4.0：迁 api 子域） */
  announcement: 'https://api.pointers-box.cc.cd/box/announcement.mcx',
  /** 应用信息（v2.2.0：嵌入包内兜底，远程可覆盖；v2.4.0：迁 api 子域，4 个数据源全同域） */
  box: 'https://api.pointers-box.cc.cd/box/box.mcx',
  /** 版本更新日志（v2.2.0：独立文件；v2.4.0：迁 api 子域） */
  versionLogs: 'https://api.pointers-box.cc.cd/box/boxbbgxrz.mcx'
} as const

// ── IPC 契约（开发计划 §5，先行冻结） ─────────────────────────

export type RestoreTarget = 'resources' | 'box'

/** 桌面端宿主操作系统（v2.6.0）：渲染层平台化 UI/文案用；Android 后端恒 'android'，鸿蒙壳恒 'harmony' */
export type DesktopPlatform = 'win32' | 'darwin' | 'linux' | 'android' | 'harmony'

export interface PBoxApi {
  /** 宿主操作系统（v2.6.0）：桌面 = process.platform；Android = 'android'。用于更新渠道等平台化 UI */
  platform: DesktopPlatform
  /** 本地应用版本（package.json version，如 2.0.0）；与远程 box.json 的 app_version 无关 */
  getAppVersion(): Promise<string>
  /** 导出配置到用户选择的文件（主题/路径/收藏等）；返回文件路径，取消返回 null */
  exportConfig(): Promise<string | null>
  /** 从文件导入配置并合并应用；成功返回配置，失败/取消返回 null */
  importConfig(): Promise<AppConfig | null>
  /** 下载历史（keepDownloadHistory 开启时才有数据） */
  listDownloadHistory(): Promise<DownloadHistoryEntry[]>
  clearDownloadHistory(): Promise<void>
  getData(): Promise<DataSnapshot>
  refreshData(force?: boolean): Promise<DataSnapshot>
  restoreData(type: RestoreTarget): Promise<boolean>
  /** 用户自建资源链接（v2.2.0：仅存本地） */
  getUserLinks(): Promise<UserLink[]>
  setUserLinks(links: UserLink[]): Promise<UserLink[]>
  /** 文件导入（桌面端弹选择框；Android 返回 null 表示不支持），返回新增/跳过计数 */
  importUserLinks(): Promise<{ added: number; skipped: number } | null>
  /** 文件导出（桌面端弹保存框；Android 返回 null 表示不支持），成功返回文件路径 */
  exportUserLinks(): Promise<string | null>
  getConfig(): Promise<AppConfig>
  setConfig(patch: Partial<AppConfig>): Promise<AppConfig>
  chooseDownloadDir(): Promise<string | null>
  hasActiveDownloads(): Promise<boolean>
  /** 用户模式头像自传（桌面弹本地图片选择；Android/鸿蒙返回 null 不支持） */
  pickAvatar(): Promise<string | null>
  openPath(path: string): Promise<boolean>
  /** 取消下载任务（取消后清理半成品文件）；仅浏览器下载可取消，更新包不支持 */
  cancelDownload(id: string): Promise<boolean>
  pauseDownload(id: string): Promise<boolean>
  resumeDownload(id: string): Promise<boolean>
  resetBrowserSession(): Promise<void>
  checkUpdate(): Promise<UpdateCheckResult>
  downloadUpdate(): Promise<void>
  installUpdate(): Promise<void>
  onNavigate(cb: (page: string) => void): () => void
  onDownloadEvent(cb: (e: DownloadEvent) => void): () => void
  onUpdateEvent(cb: (e: UpdateEvent) => void): () => void
  /** v2.4.0 分享功能：复制文本到系统剪贴板（桌面走主进程 clipboard；Android 走原生 Share 插件系统剪贴板） */
  copyText(text: string): Promise<void>
  /** v2.7.0 账号系统：远程密钥件拉取（白名单 + 10s 超时 + 512KB 上限；失败回落 remoteCache） */
  fetchMuxed(url: string): Promise<{ text: string; ok: boolean }>
}
