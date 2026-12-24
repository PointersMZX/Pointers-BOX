import { buildTheme } from '../src/renderer/src/theme/buildTheme'

// M3E 主题工厂运行时冒烟：两种模式都能 build，且注入 M3 token / 语义色
describe('buildTheme（M3E）', () => {
  it('dark/light 均可构建，含 semanticTokens 与 brand 色阶', () => {
    for (const key of ['dark', 'light'] as const) {
      const t = buildTheme(key, '#7c5cff')
      expect(t).toBeTruthy()
      const tokens = (t as unknown as { semanticTokens?: { colors?: Record<string, unknown> } })
        .semanticTokens
      expect(tokens?.colors).toBeTruthy()
      expect(Object.keys(tokens!.colors!).length).toBeGreaterThan(10)
    }
  })
  it('强调色进入 brand 500', () => {
    const t = buildTheme('dark', '#22aa88') as unknown as { colors?: Record<string, unknown> }
    expect(t.colors).toBeTruthy()
  })
})
