import {
  badgeList,
  channelFromVersion,
  fingerprint,
  isAvatarColorValid,
  avatarColorToCss,
  migrateLegacyUser,
  normAccount,
  permInfo,
  permLive,
  permStepPass,
  runSha256SelfTest,
  sha256hex,
  validateCreate,
  freshPerms,
  type Account
} from '../src/shared/account'
import { encryptMuxed, parseKeyMuxed, parseVipMuxed, pwEncrypt, pwDecrypt } from '../src/shared/mcx'

function acct(partial: Partial<Account> = {}): Account {
  return { ...normAccount({ account: 'abc', username: 'u' }), ...partial, perms: { ...freshPerms(), ...(partial.perms ?? {}) } }
}
const DAY = 86400000

describe('SHA-256 指纹（§1.3 自检向量）', () => {
  it('自检向量全过（含空串、中文）', () => {
    expect(() => runSha256SelfTest()).not.toThrow()
    expect(sha256hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
    expect(sha256hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
    expect(sha256hex('盐:a8f3:密码')).toBe('331d5a597b4f8e46e46e929f68421fbafe6472f1498d5f91e5ce0cad189cb41c')
  })
  it('fingerprint = sha256(salt + ":" + pwd)', () => {
    expect(fingerprint('s', 'p')).toBe(sha256hex('s:p'))
  })
})

describe('创建校验（§1.2 四条文案精确）', () => {
  const none: Account[] = []
  it('空用户名', () => expect(validateCreate('  ', 'abc', 'x', none)).toBe('请输入用户名'))
  it('非法账号', () => expect(validateCreate('u', 'AB', 'x', none)).toBe('账号只能用小写字母和数字（3-20 位），不能含特殊符号或中文'))
  it('空密码', () => expect(validateCreate('u', 'abc', '', none)).toBe('请输入密码'))
  it('中文密码可用（v2.7.0 取消禁中文限制，指纹走 UTF-8）', () => expect(validateCreate('u', 'abc', '密码123', none)).toBe(''))
  it('重复账号', () => expect(validateCreate('u', 'abc', 'x', [acct()])).toBe('账号已存在'))
  it('通过', () => expect(validateCreate('u', 'abc', 'pw', none)).toBe(''))
})

describe('权限生效与 14 天窗（§4.4）', () => {
  it('dev/vip 持久', () => {
    const a = acct({ perms: { ...freshPerms(), dev: true, vip: true } })
    expect(permLive(a, 'dev')).toBe(true)
    expect(permLive(a, 'vip')).toBe(true)
  })
  it('alpha 未激活/窗口内/过期', () => {
    expect(permLive(acct(), 'alpha')).toBe(false)
    const live = acct({ perms: { ...freshPerms(), alpha: { active: true, activatedAt: Date.now() - DAY } } })
    expect(permLive(live, 'alpha')).toBe(true)
    const expired = acct({ perms: { ...freshPerms(), alpha: { active: true, activatedAt: Date.now() - 15 * DAY } } })
    expect(permLive(expired, 'alpha')).toBe(false)
    const info = permInfo(expired, 'alpha')
    expect(info.expired).toBe(true)
    expect(info.live).toBe(false)
  })
})

describe('徽章组合（§4.5 决策树）', () => {
  const P = (o: Partial<ReturnType<typeof freshPerms>>) => acct({ perms: { ...freshPerms(), ...o } })
  const live = { active: true, activatedAt: Date.now() }
  it('dev → Root + 其余并排', () => {
    expect(badgeList(P({ dev: true }))).toEqual(['Root'])
    expect(badgeList(P({ dev: true, vip: true, beta: live }))).toEqual(['Root', 'Beta', 'VIP'])
  })
  it('VIP+alpha/beta → SVIP', () => {
    expect(badgeList(P({ vip: true, alpha: live }))).toEqual(['SVIP'])
    expect(badgeList(P({ vip: true, alpha: live, beta: live }))).toEqual(['SVIP'])
  })
  it('alpha+beta → MAX', () => {
    expect(badgeList(P({ alpha: live, beta: live }))).toEqual(['MAX'])
  })
  it('单权限单色', () => {
    expect(badgeList(P({ alpha: live }))).toEqual(['Alpha'])
    expect(badgeList(P({ beta: live }))).toEqual(['Beta'])
    expect(badgeList(P({ vip: true }))).toEqual(['VIP'])
    expect(badgeList(P({}))).toEqual([])
  })
})

describe('渠道判定与门槛（§2.3/§2.4）', () => {
  it('后缀映射', () => {
    expect(channelFromVersion('2.7.0')).toBe('release')
    expect(channelFromVersion('2.7.0-Alpha.1')).toBe('alpha')
    expect(channelFromVersion('2.7.0-Beta.1')).toBe('beta')
  })
  it('alpha 版需 dev 或 alpha；beta 版需任一', () => {
    const live = { active: true, activatedAt: Date.now() }
    expect(permStepPass(acct({ perms: { ...freshPerms(), beta: live } }), 'alpha')).toBe(false)
    expect(permStepPass(acct({ perms: { ...freshPerms(), alpha: live } }), 'alpha')).toBe(true)
    expect(permStepPass(acct({ perms: { ...freshPerms(), beta: live } }), 'beta')).toBe(true)
    expect(permStepPass(acct(), 'release')).toBe(true)
  })
})

describe('字母头像颜色（§1.6）', () => {
  it('预设/RGB 九位/#RRGGBB 合法；其余非法', () => {
    expect(isAvatarColorValid('红')).toBe(true)
    expect(isAvatarColorValid('255,255,255')).toBe(true)
    expect(isAvatarColorValid('256,000,000')).toBe(false)
    expect(isAvatarColorValid('#ff0000')).toBe(true)
    expect(isAvatarColorValid('blue')).toBe(false)
  })
  it('转 CSS：预设名→色值，非法→默认红', () => {
    expect(avatarColorToCss('红')).toBe('#e5484d')
    expect(avatarColorToCss('255,255,255')).toBe('255,255,255')
    expect(avatarColorToCss('nope')).toBe('#e5484d')
  })
})

describe('旧数据迁移（§7.3）', () => {
  it('localUser → 首账号；devMode → 末账号 perms.dev', () => {
    const accounts = [normAccount({ account: 'a' }), normAccount({ account: 'b' })]
    const r = migrateLegacyUser(accounts, { username: '老用户', status: '忙碌', avatar: 'data:image/png;base64,AAAA' }, true)
    expect(r.accounts[0]?.username).toBe('老用户')
    expect(r.accounts[0]?.signature).toBe('忙碌')
    expect(r.accounts[0]?.avatar).toBe('data:image/png;base64,AAAA')
    expect(r.accounts[1]?.perms.dev).toBe(true)
    expect(r.clearLocalUser).toBe(true)
    expect(r.clearDevMode).toBe(true)
  })
  it('无账号不建占位', () => {
    const r = migrateLegacyUser([], { username: 'x' }, true)
    expect(r.accounts.length).toBe(0)
  })
})

describe('远程密钥件解析（§6.2/§6.4）', () => {
  it('PWS1 字段加解密往返', () => {
    const enc = pwEncrypt('secret-密码')
    expect(enc.startsWith('PWS1.')).toBe(true)
    expect(pwDecrypt(enc)).toBe('secret-密码')
    expect(pwDecrypt('notpws')).toBe(null)
  })
  it('parseKeyMuxed 取 root/alpha/beta', () => {
    const plain = JSON.stringify({
      passwords: [
        { name: 'Root', password: pwEncrypt('luoyicheng') },
        { name: 'Alpha', password: pwEncrypt('00000001') },
        { name: 'Beta', password: pwEncrypt('10000000') }
      ]
    })
    const mcx = encryptMuxed(plain)
    const parsed = parseKeyMuxed(mcx)
    expect(parsed).toEqual({ root: 'luoyicheng', alpha: '00000001', beta: '10000000' })
  })
  it('parseVipMuxed 小写化名单', () => {
    const plain = JSON.stringify({ vip: [{ name: 'u1', account: 'ABC123' }, { name: 'u2', account: 'def456' }] })
    expect(parseVipMuxed(encryptMuxed(plain))).toEqual(['abc123', 'def456'])
  })
  it('损坏件返回 null（不抛错）', () => {
    expect(parseKeyMuxed('garbage')).toBe(null)
    expect(parseVipMuxed('garbage')).toBe(null)
  })
})
