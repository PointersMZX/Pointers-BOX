import { normalizeConfig } from '../src/shared/config'

describe('配置归一化（PRD 4.4 下载路径/Android 浏览器选项 + 主题外观 + v2.6.0 深浅双色/液态玻璃）', () => {
  const defDir = 'C:\\Users\\u\\Downloads'
  const defaults = {
    downloadDir: defDir,
    // v2.5.0：恢复内嵌浏览器，默认内置
    androidBrowser: 'builtin' as const,
    // v2.6.0：默认主题深色
    theme: 'dark' as const,
    accent: '#7c5cff',
    favorites: [],
    keepDownloadHistory: false,
    tabSleepMinutes: 5,
    homeLayout: 'compact' as const,
    // v2.6.0：更新渠道默认 GitHub（Gitee/蓝奏云已关闭）；更新类型默认稳定版
    updateChannel: 'github' as const,
    updateType: 'stable' as const,
    autoCheckUpdate: false,
    localUser: {} as const,
    devMode: false,
    // v2.6.0：旧档缺省视为已引导（仅新装为 false）
    onboarded: true,
    // v2.7.0 账号系统字段
    accounts: [],
    lastLogin: null,
    remembered: null,
    remoteCache: { keyText: '', vipText: '', at: 0 }
  }

  it('空/损坏配置回退默认值（默认深色主题）', () => {
    expect(normalizeConfig(null, defDir)).toEqual(defaults)
    expect(normalizeConfig(undefined, defDir)).toEqual(defaults)
    expect(normalizeConfig('garbage', defDir)).toEqual(defaults)
    expect(normalizeConfig({}, defDir)).toEqual(defaults)
  })

  it('合法值被保留', () => {
    expect(
      normalizeConfig(
        {
          downloadDir: 'D:\\dd',
          androidBrowser: 'system',
          theme: 'dark',
          accent: '#ff8800',
          favorites: ['1', 2, '1'],
          keepDownloadHistory: true,
          homeLayout: 'wide'
        },
        defDir
      )
    ).toEqual({
      downloadDir: 'D:\\dd',
      androidBrowser: 'system',
      theme: 'dark',
      accent: '#ff8800',
      favorites: ['1', '2'],
      keepDownloadHistory: true,
      tabSleepMinutes: 5,
      homeLayout: 'wide',
      // v2.6.0：更新渠道固定 GitHub；更新类型默认稳定版
      updateChannel: 'github',
      updateType: 'stable',
      autoCheckUpdate: false,
      localUser: {},
      devMode: false,
      onboarded: true,
      // v2.7.0 账号系统字段
      accounts: [],
      lastLogin: null,
      remembered: null,
      remoteCache: { keyText: '', vipText: '', at: 0 }
    })
  })

  it('非法值被纠正：空路径回退、浏览器非法回 builtin、主题/颜色非法回退默认', () => {
    expect(normalizeConfig({ downloadDir: '   ' }, defDir).downloadDir).toBe(defDir)
    expect(normalizeConfig({ androidBrowser: 'ie' }, defDir).androidBrowser).toBe('builtin')
    expect(normalizeConfig({ theme: 'neon' }, defDir).theme).toBe('dark')
    // v2.6.0：旧四主题键迁移（深色系→dark、white→light）
    expect(normalizeConfig({ theme: 'zj' }, defDir).theme).toBe('dark')
    expect(normalizeConfig({ theme: 'glass' }, defDir).theme).toBe('dark')
    expect(normalizeConfig({ theme: 'white' }, defDir).theme).toBe('light')
    expect(normalizeConfig({ accent: 'not-a-color' }, defDir).accent).toBe('#7c5cff')
  })

  it('v2.5.0：浏览器选择恢复双值——默认 builtin、显式 system 保留（v2.3.0~v2.4.x 存档尊重）', () => {
    expect(normalizeConfig({}, defDir).androidBrowser).toBe('builtin')
    expect(normalizeConfig({ androidBrowser: 'system' }, defDir).androidBrowser).toBe('system')
    expect(normalizeConfig({ androidBrowser: 'builtin' }, defDir).androidBrowser).toBe('builtin')
  })

  it('v2.6.0：首启引导字段——显式 false 保留（新装），缺省视为已完成', () => {
    expect(normalizeConfig({ onboarded: false }, defDir).onboarded).toBe(false)
    expect(normalizeConfig({}, defDir).onboarded).toBe(true)
  })

  it('v2.7.0：液态玻璃字段已移除，旧档不再保留该键', () => {
    expect('liquidGlass' in normalizeConfig({ liquidGlass: { light: false, dark: true } }, defDir)).toBe(false)
  })

  it('v2.7.0：账号系统字段归一化（accounts/lastLogin/remembered/remoteCache）', () => {
    const cfg = normalizeConfig(
      {
        accounts: [{ account: 'abc', passSalt: 'aa', passHash: 'bb', perms: { dev: true } }],
        lastLogin: 'abc',
        remembered: 'abc',
        remoteCache: { keyText: 'k', vipText: 'v', at: 123 }
      },
      defDir
    )
    expect(cfg.accounts?.length).toBe(1)
    expect(cfg.accounts?.[0]?.account).toBe('abc')
    expect(cfg.accounts?.[0]?.perms.dev).toBe(true)
    expect(cfg.lastLogin).toBe('abc')
    expect(cfg.remembered).toBe('abc')
    expect(cfg.remoteCache?.keyText).toBe('k')
    expect(cfg.remoteCache?.at).toBe(123)
  })

  it('v2.2.0 迁移：存档中的旧默认紫 #9f7aea 自动跟随新默认 #7c5cff', () => {
    expect(normalizeConfig({ accent: '#9f7aea' }, defDir).accent).toBe('#7c5cff')
    expect(normalizeConfig({ accent: '#9F7AEA' }, defDir).accent).toBe('#7c5cff')
    // 新默认本身的存档保持稳定
    expect(normalizeConfig({ accent: '#7c5cff' }, defDir).accent).toBe('#7c5cff')
    // 用户显式选择的其他颜色不受迁移影响
    expect(normalizeConfig({ accent: '#3182ce' }, defDir).accent).toBe('#3182ce')
  })

  it('v2.0.0：favorites 非数组回退空、数字 id 字符串化去重、history 开关仅 true 生效', () => {
    expect(normalizeConfig({ favorites: 'bad' }, defDir).favorites).toEqual([])
    expect(normalizeConfig({ favorites: [3, '3', 'x'] }, defDir).favorites).toEqual(['3', 'x'])
    expect(normalizeConfig({ keepDownloadHistory: 'yes' }, defDir).keepDownloadHistory).toBe(false)
    expect(normalizeConfig({ keepDownloadHistory: true }, defDir).keepDownloadHistory).toBe(true)
  })

  it('v2.6.0：更新渠道固定 GitHub（Gitee/蓝奏云已关闭，忽略非法渠道值）；更新类型默认稳定版、非法回稳定版；自动检测默认关闭', () => {
    expect(normalizeConfig({}, defDir).updateChannel).toBe('github')
    expect(normalizeConfig({ updateChannel: 'gitee' }, defDir).updateChannel).toBe('github') // 已关闭，固定 GitHub
    expect(normalizeConfig({ updateChannel: 'github' }, defDir).updateChannel).toBe('github')
    expect(normalizeConfig({ updateChannel: 'gitlab' }, defDir).updateChannel).toBe('github')
    // v2.6.0 修订：网盘只做手动下载入口，旧档 netdisk 自动迁回 GitHub（否则检测会走网盘分支）
    expect(normalizeConfig({ updateChannel: 'netdisk' }, defDir).updateChannel).toBe('github')
    expect(normalizeConfig({}, defDir).updateType).toBe('stable')
    expect(normalizeConfig({ updateType: 'test' }, defDir).updateType).toBe('test')
    expect(normalizeConfig({ updateType: 'invalid' }, defDir).updateType).toBe('stable')
    expect(normalizeConfig({ autoCheckUpdate: true }, defDir).autoCheckUpdate).toBe(true)
    expect(normalizeConfig({ autoCheckUpdate: false }, defDir).autoCheckUpdate).toBe(false)
    expect(normalizeConfig({ autoCheckUpdate: 'yes' }, defDir).autoCheckUpdate).toBe(false)
  })

  it('v2.1.0：tabSleepMinutes 默认 5、0 表示永不休眠、非法值回退 5', () => {
    expect(normalizeConfig({}, defDir).tabSleepMinutes).toBe(5)
    expect(normalizeConfig({ tabSleepMinutes: 0 }, defDir).tabSleepMinutes).toBe(0)
    expect(normalizeConfig({ tabSleepMinutes: 15 }, defDir).tabSleepMinutes).toBe(15)
    expect(normalizeConfig({ tabSleepMinutes: -3 }, defDir).tabSleepMinutes).toBe(5)
    expect(normalizeConfig({ tabSleepMinutes: 'x' }, defDir).tabSleepMinutes).toBe(5)
  })

  it('v2.2.0：homeLayout 默认 compact、合法值保留、非法值回退 compact', () => {
    expect(normalizeConfig({}, defDir).homeLayout).toBe('compact')
    expect(normalizeConfig({ homeLayout: 'stacked' }, defDir).homeLayout).toBe('stacked')
    expect(normalizeConfig({ homeLayout: 'wide' }, defDir).homeLayout).toBe('wide')
    expect(normalizeConfig({ homeLayout: 'grid' }, defDir).homeLayout).toBe('compact')
    expect(normalizeConfig({ homeLayout: 12 }, defDir).homeLayout).toBe('compact')
  })
})
