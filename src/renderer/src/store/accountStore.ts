// ═══════════════════════════════════════════════════════════════════
// Pointers-BOX · 账号系统状态机（v2.7.0）
// 桥接层：本模块依赖 platform.backend（getConfig/setConfig/getAppVersion/fetchMuxed），
// 桌面与 Android 共用（§9.1）；核心校验/权限计算全在 shared/account.ts（纯逻辑）。
// 铁律（§5.4.5）：建号/登录/冷启自动登入 **不** 自动 matchVip——VIP 仅由用户主动
// 「申请 / 对照名单」那一刻授予。
// 数据全存 config.json（Electron 主进程 / Capacitor 插件持久化），§7.1。
// ═══════════════════════════════════════════════════════════════════
import { create } from 'zustand'
import type { AppConfig } from '../../../shared/types'
import { backend } from '../platform'
import {
  badgeList,
  channelFromVersion,
  fingerprint,
  migrateLegacyUser,
  normAccount,
  permInfo,
  permLive,
  randomSaltHex,
  validateCreate,
  FETCH_MAX_BYTES,
  KEY_URL,
  VIP_URL,
  type Account,
  type Channel,
  type PermInfo,
  type PermLevel,
  type RemoteCache
} from '../../../shared/account'
import { parseKeyMuxed, parseVipMuxed } from '../../../shared/mcx'

export type AuthPhase = 'loading' | 'onboarding' | 'login' | 'active'

export interface AccountResult {
  ok: boolean
  err?: string
  reason?: string
  account?: Account
  loggedOut?: boolean
  remain?: number
  list?: string[]
}

interface AccountState {
  /** 全部账号（含未设密码的占位） */
  accounts: Account[]
  /** 当前登录账号（引用自 accounts） */
  current: Account | null
  /** 版本渠道（release/alpha/beta，§2.3） */
  channel: Channel
  /** 首启引导 / 登录页 / 主界面 */
  phase: AuthPhase
  lastLogin: string | null
  remembered: string | null
  remoteCache: RemoteCache
  /** 初始化：迁移旧数据 + 渠道判定 + 引导/登录/自动登入决策（§2/§3.2） */
  bootstrap: () => Promise<void>
  createAccount: (username: string, account: string, password: string) => AccountResult
  setSecurityQuestion: (question: string, answer: string) => AccountResult
  login: (account: string, password: string, remember: boolean) => AccountResult
  logout: () => void
  switchAccount: (account: string, password: string) => AccountResult
  removeAccount: (account: string, password: string) => AccountResult
  resetPasswordViaSecurity: (account: string, answer: string, newPassword: string) => AccountResult
  updateProfile: (
    patch: Partial<Pick<Account, 'username' | 'signature' | 'avatarLetter' | 'avatarColor' | 'avatar'>>
  ) => void
  updateSecurityQuestion: (question: string, answer: string) => AccountResult
  activate: (level: 'dev' | 'alpha' | 'beta', code: string) => Promise<AccountResult>
  /** 手动开关开发者模式（§8.7：dev 可手动关闭；开启只经两步激活） */
  setDevMode: (dev: boolean) => void
  matchVip: () => Promise<AccountResult>
  fetchRemote: () => Promise<{ key: string | null; vip: string | null; fresh: boolean }>
  /** 权限视图（设置页/权限子页用） */
  permView: (level: PermLevel) => PermInfo
  badges: () => string[]
  isDevLive: () => boolean
  /** 账号门完成后进入主界面（app-setup 引导仍由 cfg.onboarded 独立门控） */
  enterApp: () => void
}

// 防闪变快存（§3.3）：localStorage 缓存 lastLogin/remembered，冷启读盘前先定 UI
const CACHE_KEY = 'pbox-account'
function readAccountCache(): { lastLogin: string | null; remembered: string | null } {
  if (typeof localStorage === 'undefined') return { lastLogin: null, remembered: null }
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') as Record<string, unknown>
    return {
      lastLogin: typeof c['lastLogin'] === 'string' ? c['lastLogin'] : null,
      remembered: typeof c['remembered'] === 'string' ? c['remembered'] : null
    }
  } catch {
    return { lastLogin: null, remembered: null }
  }
}

function writeAccountCache(lastLogin: string | null, remembered: string | null): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ lastLogin, remembered }))
  } catch {
    /* 忽略 */
  }
}

function emptyCache(): RemoteCache {
  return { keyText: '', vipText: '', at: 0 }
}

export const useAccountStore = create<AccountState>((set, get) => {
  const persist = (writeLastLogin: boolean): void => {
    const s = get()
    const patch: Partial<AppConfig> = {
      accounts: s.accounts,
      remembered: s.remembered,
      remoteCache: s.remoteCache
    }
    if (writeLastLogin) patch.lastLogin = s.current ? s.current.account : null
    writeAccountCache(s.current ? s.current.account : null, s.remembered)
    void backend.setConfig(patch).catch(() => {})
  }

  const accountBy = (name: string): Account | undefined =>
    get().accounts.find((a) => a.account === String(name).trim())

  return {
    accounts: [],
    current: null,
    channel: 'release',
    phase: 'loading',
    lastLogin: null,
    remembered: null,
    remoteCache: emptyCache(),

    bootstrap: async () => {
      let config: AppConfig
      try {
        config = await backend.getConfig()
      } catch {
        return
      }

      // 旧数据迁移（§7.3，一次性、幂等）：localUser/devMode → accounts
      const migrated = migrateLegacyUser(
        (config.accounts ?? []).map((v) => normAccount(v)),
        config.localUser,
        config.devMode === true
      )
      const accounts = migrated.accounts
      if (migrated.clearLocalUser || migrated.clearDevMode) {
        const patch: Partial<AppConfig> = { accounts }
        if (migrated.clearLocalUser) patch.localUser = {}
        if (migrated.clearDevMode) patch.devMode = false
        void backend.setConfig(patch).catch(() => {})
      }

      // 渠道判定（§2.3）
      let ver = ''
      try {
        ver = String(await backend.getAppVersion())
      } catch {
        ver = ''
      }
      const channel = channelFromVersion(ver)

      // 预填优先级（§3.2）：本地缓存 → settings.remembered → lastLogin → 仅一个账号时取之
      const cache = readAccountCache()
      const lastLogin = config.lastLogin ?? cache.lastLogin ?? null
      let remembered = config.remembered ?? cache.remembered ?? null
      if (!remembered && accounts.length === 1) remembered = accounts[0]?.account ?? null

      set({ accounts, channel, lastLogin, remembered, remoteCache: config.remoteCache ?? emptyCache() })

      // 首启引导条件（§2.1）：无任何已设密码账号 → 创建流程
      if (!accounts.some((a) => a.passHash)) {
        set({ phase: 'onboarding' })
        return
      }
      // 冷启自动登入（§3.2）：lastLogin 在且账号仍存在 → 免密直入（不自动提权）
      if (lastLogin) {
        const a = accounts.find((x) => x.account === lastLogin)
        if (a) {
          set({ current: a, phase: 'active' })
          return
        }
      }
      set({ phase: 'login' })
    },

    createAccount: (username, account, password) => {
      const s = get()
      const err = validateCreate(username, account, password, s.accounts)
      if (err) return { ok: false, err }
      const a = normAccount({
        username: String(username).trim(),
        account: String(account).trim().toLowerCase()
      })
      a.passSalt = randomSaltHex()
      a.passHash = fingerprint(a.passSalt, password)
      const accounts = [...s.accounts, a]
      set({ accounts, current: a })
      persist(true)
      return { ok: true, account: a }
    },

    setSecurityQuestion: (question, answer) => {
      const s = get()
      if (!s.current) return { ok: false, err: '未登录' }
      if (!String(question).trim()) return { ok: false, err: '请输入密保问题' }
      if (!answer) return { ok: false, err: '请输入密保答案' }
      if (/[一-鿿]/u.test(answer)) return { ok: false, err: '密保答案不能包含中文' }
      const cur = s.current
      cur.secQuestion = String(question).trim()
      cur.secSalt = randomSaltHex()
      cur.secHash = fingerprint(cur.secSalt, answer)
      const accounts = s.accounts.map((a) => (a.account === cur.account ? cur : a))
      set({ accounts, current: cur })
      persist(false)
      return { ok: true }
    },

    login: (account, password, remember) => {
      const a = accountBy(account)
      if (!a) return { ok: false, err: '账号不存在' }
      if (!a.passHash) return { ok: false, err: '该账号未设置密码，无法登录' }
      if (fingerprint(a.passSalt, password) !== a.passHash) return { ok: false, err: '密码不正确' }
      set({ current: a, remembered: remember ? a.account : null })
      persist(true)
      return { ok: true, account: a }
    },

    logout: () => {
      set({ current: null, lastLogin: null, phase: 'login' })
      persist(true)
    },

    switchAccount: (account, password) => {
      const s = get()
      const a = accountBy(account)
      if (!a) return { ok: false, err: '账号不存在' }
      if (s.current && s.current.account === a.account) return { ok: false, err: '该账号已处于登录状态' }
      if (!a.passHash) return { ok: false, err: '该账号未设置密码，无法切换' }
      if (fingerprint(a.passSalt, password) !== a.passHash) return { ok: false, err: '密码不正确' }
      set({ current: a, remembered: a.account })
      persist(true)
      return { ok: true, account: a }
    },

    removeAccount: (account, password) => {
      const s = get()
      const a = accountBy(account)
      if (!a) return { ok: false, err: '账号不存在' }
      if (!a.passHash) return { ok: false, err: '该账号未设置密码，无法校验身份' }
      if (fingerprint(a.passSalt, password) !== a.passHash) return { ok: false, err: '账号或密码不正确' }
      const wasCurrent = !!(s.current && s.current.account === a.account)
      const accounts = s.accounts.filter((x) => x.account !== a.account)
      // 删除当前登录账号 → 回到登录页（无账号则回首启创建）；lastLogin 抹空
      const phase: AccountState['phase'] = wasCurrent
        ? accounts.length > 0
          ? 'login'
          : 'onboarding'
        : s.phase
      set({ accounts, current: wasCurrent ? null : s.current, phase })
      persist(true) // 删除当前登录账号 → lastLogin 抹空 → 下次进登录页
      return { ok: true, loggedOut: wasCurrent, remain: accounts.length }
    },

    resetPasswordViaSecurity: (account, answer, newPassword) => {
      const a = accountBy(account)
      if (!a) return { ok: false, err: '账号不存在' }
      if (!a.secHash) return { ok: false, err: '该账号未设置密保问题' }
      if (fingerprint(a.secSalt, answer) !== a.secHash) return { ok: false, err: '密保答案不正确' }
      if (!newPassword) return { ok: false, err: '请输入新密码' }
      if (/[一-鿿]/u.test(newPassword)) return { ok: false, err: '密码不能包含中文' }
      a.passSalt = randomSaltHex()
      a.passHash = fingerprint(a.passSalt, newPassword)
      const accounts = get().accounts.map((x) => (x.account === a.account ? a : x))
      set({ accounts })
      persist(false)
      return { ok: true }
    },

    updateProfile: (patch) => {
      const s = get()
      if (!s.current) return
      const cur = { ...s.current }
      if (patch.username !== undefined) cur.username = String(patch.username)
      if (patch.signature !== undefined) cur.signature = String(patch.signature)
      if (patch.avatarLetter !== undefined) cur.avatarLetter = patch.avatarLetter
      if (patch.avatarColor !== undefined) cur.avatarColor = patch.avatarColor
      if (patch.avatar !== undefined) cur.avatar = String(patch.avatar)
      const accounts = s.accounts.map((a) => (a.account === cur.account ? cur : a))
      set({ accounts, current: cur })
      persist(false)
    },

    updateSecurityQuestion: (question, answer) => get().setSecurityQuestion(question, answer),

    activate: async (level: 'dev' | 'alpha' | 'beta', code) => {
      const s = get()
      if (!s.current) return { ok: false, err: '未登录' }
      const r = await s.fetchRemote()
      if (!r.key) return { ok: false, err: '无法获取激活密码文件（离线且无本地缓存），请联网后重试' }
      const parsed = parseKeyMuxed(r.key)
      const key = level === 'dev' ? 'root' : level
      if (!parsed || parsed[key] === undefined) {
        return { ok: false, err: '激活密码文件缺少 ' + key + ' 密码条目' }
      }
      if (code !== parsed[key]) return { ok: false, err: '激活密码不正确' }
      const cur = s.current
      if (level === 'dev') {
        cur.perms.dev = true
      } else {
        cur.perms[level].active = true
        cur.perms[level].activatedAt = Date.now()
      }
      const accounts = s.accounts.map((a) => (a.account === cur.account ? cur : a))
      set({ accounts, current: cur })
      persist(false)
      return { ok: true }
    },

    setDevMode: (dev) => {
      const s = get()
      if (!s.current) return
      const cur = { ...s.current, perms: { ...s.current.perms, dev } }
      const accounts = s.accounts.map((a) => (a.account === cur.account ? cur : a))
      set({ accounts, current: cur })
      persist(false)
    },

    matchVip: async () => {
      const s = get()
      const r = await s.fetchRemote()
      const list = r.vip ? parseVipMuxed(r.vip) : null
      if (!list) return { ok: false, reason: 'vip 名单不可用（离线且无缓存）' }
      if (s.current) {
        const cur = { ...s.current }
        cur.perms.vip = list.includes(cur.account.toLowerCase())
        const accounts = s.accounts.map((a) => (a.account === cur.account ? cur : a))
        set({ accounts, current: cur })
        persist(false)
      }
      return { ok: true, list }
    },

    fetchRemote: async () => {
      const s = get()
      let keyText = s.remoteCache.keyText || null
      let vipText = s.remoteCache.vipText || null
      let fresh = false
      const [kr, vr] = await Promise.all([
        backend.fetchMuxed(KEY_URL).catch(() => null),
        backend.fetchMuxed(VIP_URL).catch(() => null)
      ])
      if (kr && kr.ok && kr.text.length < FETCH_MAX_BYTES) {
        keyText = kr.text
        fresh = true
      }
      if (vr && vr.ok && vr.text.length < FETCH_MAX_BYTES) {
        vipText = vr.text
        fresh = true
      }
      if (fresh) {
        const remoteCache = { keyText: keyText || '', vipText: vipText || '', at: Date.now() }
        set({ remoteCache })
        void backend.setConfig({ remoteCache }).catch(() => {})
      }
      return { key: keyText, vip: vipText, fresh }
    },

    permView: (level) => {
      const s = get()
      if (!s.current) return { live: false, explicit: false, daysLeft: 0, expired: false }
      return permInfo(s.current, level)
    },

    badges: () => {
      const s = get()
      return s.current ? badgeList(s.current) : []
    },

    isDevLive: () => {
      const s = get()
      return !!s.current && permLive(s.current, 'dev')
    },

    enterApp: () => {
      set({ phase: 'active' })
    }
  }
})
