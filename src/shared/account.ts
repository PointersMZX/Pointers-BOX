// ═══════════════════════════════════════════════════════════════════
// Pointers-BOX · 本地账号系统与权限体系（v2.7.0）
// 规格：Account-Offline SPEC（D:\Agent\Account-Offline\SPEC.md）
//   · 本地多账号（用户名不限 / 账号 [a-z0-9]3-20 / 密码与密保答案不限字符·可含中文，
//     指纹=盐+SHA-256 不落明文；v2.7.0 起取消"禁中文"限制——UTF-8 编码后哈希无差别）
//   · 密保问题与账号找回（§1.5 规范新增：问题明文、答案指纹独立盐）
//   · 字母头像（§1.6 规范新增：26 字母 + 预设色/R,G,B/#RRGGBB，默认红 A）
//   · 权限四级（开发者 > Alpha > VIP > Beta）+ 组合徽章 Root/SVIP/MAX + 单权限色标
//   · Alpha/Beta 激活：passwords.mcx 当期密码验证，14 天激活窗（换密码 ≠ 失权限）
//   · VIP：vip.mcx 名单匹配（仅用户主动「申请/对照名单」授予，禁止自动提权）
//   · 安装版本含 -Alpha/-Beta 后缀 → 首启引导追加强制激活步骤
// 纯逻辑模块：无 DOM / 无平台依赖，桌面与 Android 共用（§9.1 桥接层收敛平台差异）
// 参考实现：甘露影视 auth.js / mcx.js / dev-activation.js（同算法同密钥，跨应用一致）
// ═══════════════════════════════════════════════════════════════════

// ── 常量（附录 C）─────────────────────────────────────────────────
export const ACCOUNT_RE = /^[a-z0-9]{3,20}$/
export const PERM_WINDOW_DAYS = 14
export const PERM_ORDER = ['dev', 'alpha', 'vip', 'beta'] as const
export const PERM_LABEL: Record<PermLevel, string> = {
  dev: '开发者模式',
  alpha: 'Alpha',
  vip: 'VIP',
  beta: 'Beta'
}
export const VIP_LIMIT = 10
export const VIP_APPLY_EMAIL = '466620751@qq.com'
export const GROUP_MIN_DAYS = 21
export const KEY_URL = 'https://api.pointers-box.cc.cd/key/passwords.mcx'
export const VIP_URL = 'https://api.pointers-box.cc.cd/key/vip.mcx'
export const FETCH_TIMEOUT = 10000
export const FETCH_MAX_BYTES = 512 * 1024
export const SALT_LEN = 16
export const AVATAR_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
export const AVATAR_DEFAULT_LETTER = 'A'
export const AVATAR_DEFAULT_COLOR = '红'

export type PermLevel = 'dev' | 'alpha' | 'vip' | 'beta'
export type Channel = 'release' | 'alpha' | 'beta'

export interface PermState {
  dev: boolean
  alpha: { active: boolean; activatedAt: number }
  beta: { active: boolean; activatedAt: number }
  vip: boolean
}

export interface Account {
  username: string
  account: string
  passSalt: string
  passHash: string
  /** 密保问题（明文，找回时展示；见 §1.5） */
  secQuestion: string
  /** 密保答案指纹（独立盐 + SHA-256，不落明文） */
  secSalt: string
  secHash: string
  /** 字母头像（§1.6：26 字母之一，默认 A） */
  avatarLetter: string
  /** 字母头像底色（预设色名 / R,G,B / #RRGGBB；默认红色） */
  avatarColor: string
  /** 图片头像（dataURL；仅桌面端可上传，非空时优先于字母头像显示） */
  avatar: string
  signature: string
  perms: PermState
}

export interface RemoteCache {
  keyText: string
  vipText: string
  at: number
}

/** 徽章色值表（附录 B） */
export const BADGE_STYLE: Record<string, { bg: string; fg: string; border: string }> = {
  Root: { bg: 'rgba(139, 48, 214, 0.22)', fg: '#b06fe6', border: 'rgba(139, 48, 214, 0.55)' }, // 紫
  Alpha: { bg: 'rgba(66, 153, 225, 0.18)', fg: '#4d9fe8', border: 'rgba(66, 153, 225, 0.5)' }, // 蓝
  Beta: { bg: 'rgba(154, 154, 154, 0.22)', fg: '#bdbdbd', border: 'rgba(154, 154, 154, 0.5)' }, // 银
  VIP: { bg: 'rgba(237, 100, 166, 0.18)', fg: '#ed64a6', border: 'rgba(237, 100, 166, 0.5)' }, // 粉
  SVIP: { bg: 'rgba(212, 176, 111, 0.22)', fg: '#d4b06f', border: 'rgba(212, 176, 111, 0.6)' }, // 金
  MAX: { bg: 'rgba(255, 103, 104, 0.2)', fg: '#ff6768', border: 'rgba(255, 103, 104, 0.55)' } // 红
}

// ── 字母头像预设色（§1.6 三选一之一：色板直接选）─────────────────────
export const AVATAR_PRESET_COLORS: readonly { name: string; value: string }[] = [
  { name: '红', value: '#e5484d' },
  { name: '橙', value: '#f76b15' },
  { name: '黄', value: '#d4a72c' },
  { name: '绿', value: '#30a46c' },
  { name: '青', value: '#12a594' },
  { name: '蓝', value: '#3e82f7' },
  { name: '紫', value: '#7c5cff' },
  { name: '粉', value: '#e659a8' },
  { name: '棕', value: '#9e6b4a' },
  { name: '灰', value: '#8a8a8a' }
]

// ═══════════════ 纯 JS SHA-256（零依赖；指纹=盐+密码）═══════════════
// K=cbrt(素数) 小数前32位、H=sqrt(素数) 小数前32位。固化字面量（node:crypto 交叉验证全绿）；
// 不用运行时 Math.pow 生成，避免浏览器/node libm 浮点末位差导致常数漂移。所有 32 位加法走 safeAdd。
function safeAdd(x: number, y: number): number {
  const lsw = (x & 0xffff) + (y & 0xffff)
  const msw = (x >>> 16) + (y >>> 16) + (lsw >>> 16)
  return (msw << 16) | (lsw & 0xffff)
}
function rotR(v: number, n: number): number {
  return (v >>> n) | (v << (32 - n))
}
const K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]
const H_INIT = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]

function sha256hexRaw(str: string): string {
  const data = Array.from(new TextEncoder().encode(str))
  const bitLen = data.length * 8
  data.push(0x80)
  while (data.length % 64 !== 56) data.push(0)
  for (let i = 7; i >= 0; i--) data.push((bitLen / Math.pow(2, i * 8)) & 0xff)
  const h = [...H_INIT]
  for (let off = 0; off < data.length; off += 64) {
    const w = new Array<number>(64)
    for (let i = 0; i < 16; i++) {
      w[i] =
        ((data[off + i * 4] ?? 0) << 24) |
        ((data[off + i * 4 + 1] ?? 0) << 16) |
        ((data[off + i * 4 + 2] ?? 0) << 8) |
        (data[off + i * 4 + 3] ?? 0)
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotR(w[i - 15]!, 7) ^ rotR(w[i - 15]!, 18) ^ (w[i - 15]! >>> 3)
      const s1 = rotR(w[i - 2]!, 17) ^ rotR(w[i - 2]!, 19) ^ (w[i - 2]! >>> 10)
      w[i] = safeAdd(safeAdd(safeAdd(w[i - 16]!, s0), w[i - 7]!), s1)
    }
    let a = h[0]!, b = h[1]!, c = h[2]!, d = h[3]!, e = h[4]!, f = h[5]!, g = h[6]!, hh = h[7]!
    for (let i = 0; i < 64; i++) {
      const S1 = rotR(e, 6) ^ rotR(e, 11) ^ rotR(e, 25)
      const ch = (e & f) ^ (~e & g)
      const t1 = safeAdd(safeAdd(safeAdd(safeAdd(hh, S1), ch), K[i]!), w[i]!)
      const S0 = rotR(a, 2) ^ rotR(a, 13) ^ rotR(a, 22)
      const maj = (a & b) ^ (a & c) ^ (b & c)
      const t2 = safeAdd(S0, maj)
      hh = g
      g = f
      f = e
      e = safeAdd(d, t1)
      d = c
      c = b
      b = a
      a = safeAdd(t1, t2)
    }
    h[0] = safeAdd(h[0]!, a)
    h[1] = safeAdd(h[1]!, b)
    h[2] = safeAdd(h[2]!, c)
    h[3] = safeAdd(h[3]!, d)
    h[4] = safeAdd(h[4]!, e)
    h[5] = safeAdd(h[5]!, f)
    h[6] = safeAdd(h[6]!, g)
    h[7] = safeAdd(h[7]!, hh)
  }
  return h
    .map((x) => (x >>> 0).toString(16).padStart(8, '0'))
    .join('')
}

// 自检向量（多组，含空串与多字节中文）
const SHA_VECTORS: [string, string][] = [
  ['abc', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
  ['', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
  ['The quick brown fox jumps over the lazy dog', 'd7a8fbb307d7809469ca9abcb0082e4f8d5651e46d3cdb762d02d0bf37c9e592'],
  ['盐:a8f3:密码', '331d5a597b4f8e46e46e929f68421fbafe6472f1498d5f91e5ce0cad189cb41c']
]

let selfTestDone = false
/** 自检向量校验（首次调用与测试用；失败即抛错，防实现漂移） */
export function runSha256SelfTest(): void {
  for (const [s, expect] of SHA_VECTORS) {
    const got = sha256hexRaw(s)
    if (got !== expect) throw new Error('sha256 self-test failed: ' + s)
  }
  selfTestDone = true
}

/** SHA-256 十六进制指纹（首次调用时自检） */
export function sha256hex(str: string): string {
  if (!selfTestDone) runSha256SelfTest()
  return sha256hexRaw(str)
}

/** 随机盐：16 字节 → 32 位小写十六进制（crypto 优先，回落 Math.random） */
export function randomSaltHex(): string {
  let buf: number[] | null = null
  try {
    const cr = globalThis.crypto
    if (cr && typeof cr.getRandomValues === 'function') buf = Array.from(cr.getRandomValues(new Uint8Array(SALT_LEN)))
  } catch {
    /* 回落 */
  }
  if (!buf) buf = Array.from({ length: SALT_LEN }, () => Math.floor(Math.random() * 256))
  return buf.map((b) => b.toString(16).padStart(2, '0')).join('')
}

// ═══════════════ 数据模型 ═══════════════
/** 全新权限状态 */
export function freshPerms(): PermState {
  return {
    dev: false,
    alpha: { active: false, activatedAt: 0 },
    beta: { active: false, activatedAt: 0 },
    vip: false
  }
}

/** 账号归一化（任意来源收敛为合法 Account；缺省补默认） */
export function normAccount(raw: unknown, fallbackName = ''): Account {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  const permsRaw = (typeof r['perms'] === 'object' && r['perms'] !== null
    ? r['perms']
    : {}) as Record<string, unknown>
  const alphaRaw = (typeof permsRaw['alpha'] === 'object' && permsRaw['alpha'] !== null
    ? permsRaw['alpha']
    : {}) as Record<string, unknown>
  const betaRaw = (typeof permsRaw['beta'] === 'object' && permsRaw['beta'] !== null
    ? permsRaw['beta']
    : {}) as Record<string, unknown>
  return {
    username: String(r['username'] ?? ''),
    account: String(r['account'] ?? fallbackName ?? ''),
    passSalt: String(r['passSalt'] ?? ''),
    passHash: String(r['passHash'] ?? ''),
    secQuestion: String(r['secQuestion'] ?? ''),
    secSalt: String(r['secSalt'] ?? ''),
    secHash: String(r['secHash'] ?? ''),
    avatarLetter: normalizeAvatarLetter(r['avatarLetter']),
    avatarColor: String(r['avatarColor'] ?? AVATAR_DEFAULT_COLOR),
    avatar: String(r['avatar'] ?? ''),
    signature: String(r['signature'] ?? ''),
    perms: {
      dev: permsRaw['dev'] === true,
      alpha: {
        active: alphaRaw['active'] === true,
        activatedAt: typeof alphaRaw['activatedAt'] === 'number' ? alphaRaw['activatedAt'] : 0
      },
      beta: {
        active: betaRaw['active'] === true,
        activatedAt: typeof betaRaw['activatedAt'] === 'number' ? betaRaw['activatedAt'] : 0
      },
      vip: permsRaw['vip'] === true
    }
  }
}

// ═══════════════ 字母头像（§1.6）═══════════════
/** 归一化字母：大写、仅 A–Z，非法回落默认 A */
export function normalizeAvatarLetter(v: unknown): string {
  if (typeof v === 'string') {
    const t = v.trim().toUpperCase()
    if (/^[A-Z]$/.test(t)) return t
  }
  return AVATAR_DEFAULT_LETTER
}

/** 颜色写法校验（§1.6 三选一）：预设色名 / R,G,B（各 3 位 000-255）/ #RRGGBB */
export function isAvatarColorValid(v: unknown): boolean {
  if (typeof v !== 'string') return false
  const t = v.trim()
  if (AVATAR_PRESET_COLORS.some((c) => c.name === t)) return true
  const rgb = /^(\d{3}),(\d{3}),(\d{3})$/.exec(t)
  if (rgb) return [rgb[1]!, rgb[2]!, rgb[3]!].every((n) => parseInt(n, 10) <= 255)
  return /^#[0-9a-fA-F]{6}$/.test(t)
}

/** 颜色代码 → CSS 颜色（非法回落默认红色） */
export function avatarColorToCss(v: unknown): string {
  if (typeof v !== 'string') return AVATAR_PRESET_COLORS[0]!.value
  const t = v.trim()
  const preset = AVATAR_PRESET_COLORS.find((c) => c.name === t)
  if (preset) return preset.value
  const rgb = /^(\d{3}),(\d{3}),(\d{3})$/.exec(t)
  if (rgb && [rgb[1]!, rgb[2]!, rgb[3]!].every((n) => parseInt(n, 10) <= 255)) return t
  if (/^#[0-9a-fA-F]{6}$/.test(t)) return t.toLowerCase()
  return AVATAR_PRESET_COLORS[0]!.value
}

// ═══════════════ 指纹 / 校验（§1.2/§1.3）═══════════════
/** 密码指纹 = SHA-256(盐 + ":" + 密码) */
export function fingerprint(saltHex: string, password: string): string {
  return sha256hex(saltHex + ':' + password)
}

/** 创建校验（§1.2 四条错误文案，逐条精确） */
export function validateCreate(
  username: string,
  account: string,
  password: string,
  existingAccounts: readonly Account[]
): string {
  if (!String(username).trim()) return '请输入用户名'
  const acc = String(account).trim().toLowerCase()
  if (!ACCOUNT_RE.test(acc)) return '账号只能用小写字母和数字（3-20 位），不能含特殊符号或中文'
  if (!password) return '请输入密码'
  if (existingAccounts.some((a) => a.account === acc)) return '账号已存在'
  return ''
}

/** 渠道判定（§2.3）：版本号 -Alpha/-Beta 后缀 */
export function channelFromVersion(version: string): Channel {
  const v = String(version || '')
  if (v.includes('-Alpha')) return 'alpha'
  if (v.includes('-Beta')) return 'beta'
  return 'release'
}

// ═══════════════ 权限计算（§4.4/§4.5）═══════════════
/** 生效判定：alpha/beta 在 14 天窗内才算有效；dev/vip 持久 */
export function permLive(a: Pick<Account, 'perms'>, level: PermLevel): boolean {
  if (level === 'dev') return !!a.perms.dev
  if (level === 'vip') return !!a.perms.vip
  const p = a.perms[level]
  if (!p || !p.active || !p.activatedAt) return false
  return Date.now() < p.activatedAt + PERM_WINDOW_DAYS * 86400000
}

export interface PermInfo {
  live: boolean
  /** alpha/beta：显式激活过（含已过期） */
  explicit: boolean
  /** alpha/beta：剩余天数（向下取整到 0） */
  daysLeft: number
  /** alpha/beta：曾激活但已过期 */
  expired: boolean
}

/** 权限状态视图（含过期态与剩余天数） */
export function permInfo(a: Pick<Account, 'perms'>, level: PermLevel, now = Date.now()): PermInfo {
  const info: PermInfo = { live: permLive(a, level), explicit: false, daysLeft: 0, expired: false }
  if (level === 'alpha' || level === 'beta') {
    const p = a.perms[level]
    info.explicit = !!(p && p.active && p.activatedAt)
    info.daysLeft =
      p && p.activatedAt
        ? Math.max(0, Math.ceil((p.activatedAt + PERM_WINDOW_DAYS * 86400000 - now) / 86400000))
        : 0
    info.expired = info.explicit && !info.live
  }
  return info
}

/** 徽章组合（§4.5 决策树）：
 *  dev 激活时：Root 紫 + 其余所有已激活权限各一枚并排排放，完全不合并
 *  非 dev：alpha/beta+vip=SVIP 金；alpha+beta=MAX 红；否则单权限色标 */
export function badgeList(a: Pick<Account, 'perms'>): string[] {
  const has = (l: PermLevel): boolean => permLive(a, l)
  if (has('dev')) {
    const out = ['Root']
    if (has('alpha')) out.push('Alpha')
    if (has('beta')) out.push('Beta')
    if (has('vip')) out.push('VIP')
    return out
  }
  if (has('vip') && (has('alpha') || has('beta'))) return ['SVIP']
  if (has('alpha') && has('beta')) return ['MAX']
  if (has('alpha')) return ['Alpha']
  if (has('beta')) return ['Beta']
  if (has('vip')) return ['VIP']
  return []
}

/** 强制激活门槛（§2.4）：alpha 版需 dev 或 alpha；beta 版需任一权限；正式版无此步骤 */
export function permStepPass(a: Pick<Account, 'perms'>, channel: Channel): boolean {
  if (channel === 'alpha') return permLive(a, 'dev') || permLive(a, 'alpha')
  if (channel === 'beta') return PERM_ORDER.some((l) => permLive(a, l))
  return true
}

/** 门槛提示文案（激活面板底部） */
export function permStepTip(channel: Channel, pass: boolean): string {
  if (pass) return '权限激活完成，点击进入应用。'
  return channel === 'alpha'
    ? '本版本为 Alpha 内测版，请激活 Alpha 或更高级权限后继续。'
    : '本版本为 Beta 公测版，请激活任一权限后继续。'
}

// ═══════════════ 旧数据迁移（§7.3，一次性、幂等）═══════════════
/** 旧本地用户资料（v2.6.0 用户模式）：无字母头像字段，图片头像不进字母体系 */
export interface LegacyLocalUser {
  username?: string
  avatar?: string
  signature?: string
  /** v2.6.0 独立「状态」字段 → 并入签名 */
  status?: string
}

export interface MigrationResult {
  accounts: Account[]
  clearLocalUser: boolean
  clearDevMode: boolean
}

/** 迁移（§7.3）：localUser 资料 → 首账号同名字段；全局 devMode → 末账号 perms.dev。
 *  无账号时不建占位（空账号 = 首启引导的触发条件）。
 *  v2.7.0：桌面端旧图片头像（dataURL）并入首账号 avatar（非空时优先于字母头像显示）。 */
export function migrateLegacyUser(
  accounts: Account[],
  localUser?: LegacyLocalUser | null,
  devMode = false
): MigrationResult {
  const out = accounts.map((a) => ({ ...a, perms: { ...a.perms } }))
  let clearLocalUser = false
  let clearDevMode = false

  const hasProfile =
    !!localUser && typeof localUser === 'object' && Object.keys(localUser).length > 0
  if (hasProfile && out.length > 0 && !out[0]!.username) {
    const first = out[0]!
    const name = String(localUser!.username ?? '').trim()
    if (name) first.username = name
    // 状态并入签名（SPEC 账号模型无 status 字段）
    const sig = String(localUser!.signature ?? '').trim() || String(localUser!.status ?? '').trim()
    if (sig) first.signature = sig
    // 旧图片头像（dataURL）并入
    if (localUser!.avatar) first.avatar = String(localUser!.avatar)
    clearLocalUser = true
  } else if (hasProfile && out.length > 0) {
    clearLocalUser = true
  }

  if (devMode && out.length > 0) {
    out[out.length - 1]!.perms.dev = true
    clearDevMode = true
  }

  return { accounts: out, clearLocalUser, clearDevMode }
}
