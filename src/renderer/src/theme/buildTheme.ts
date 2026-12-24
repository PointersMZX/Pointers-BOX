// ═══════════════════════════════════════════════════════════════════
// Pointers-BOX · Material 3 Expressive 主题（v2.7.0 M3E 换代）
// 设计语言：M3E 形状阶梯 / 色调面分层 / 弹簧动效 / 粗字阶。
// 配色定案：深色=纯黑、浅色=纯白，紫色只出现在可自定义强调色。
// 色彩角色与形状/动效 token 全部注入 :root（Win7 E22/Chromium 108 兼容：
// 全 hex/rgba，不用 color-mix/oklch/linear()）。液态玻璃材质链已整体退役。
// 类名 .pbox-glass 等保留（组件 DOM 零改动），语义重定义为 M3 色调面。
// ═══════════════════════════════════════════════════════════════════
import { extendTheme, type Theme } from '@chakra-ui/react'
import {
  accentScale,
  DEFAULT_ACCENT,
  hexToRgb,
  mixColor,
  type ThemeKey
} from '../../../shared/theme'

export function hexToRgba(hex: string, alpha: number): string {
  const c = hexToRgb(hex) ?? hexToRgb(DEFAULT_ACCENT)!
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${alpha})`
}

// ── M3 色彩角色（纯黑白基底；容器色 = 强调色衍生 + 中性灰分层） ──
// 定案：深色=纯黑、浅色=纯白，基底零紫调（对齐 LGVideo f27425f）
interface M3Surfaces {
  colorMode: 'dark' | 'light'
  surface: string
  surfaceLow: string
  surfaceC: string
  surfaceHigh: string
  surfaceHighest: string
  onSurface: string
  onSurfaceVariant: string
  outline: string
  outlineVariant: string
  secondaryContainer: string
  onSecondaryContainer: string
  error: string
  onError: string
  inverseSurface: string
  inverseOnSurface: string
  scrim: string
  navIdle: string
  navHover: string
  stateHover: string
  statePress: string
  elev1: string
  elev2: string
  elev3: string
  containerBase: string
}

const SURFACES: Record<ThemeKey, M3Surfaces> = {
  dark: {
    colorMode: 'dark',
    surface: '#000000',
    surfaceLow: '#0b0b0b',
    surfaceC: '#121212',
    surfaceHigh: '#1a1a1a',
    surfaceHighest: '#242424',
    onSurface: '#f2f2f2',
    onSurfaceVariant: '#9a9a9a',
    outline: '#8a8a8a',
    outlineVariant: 'rgba(255, 255, 255, 0.14)',
    secondaryContainer: '#2e2e2e',
    onSecondaryContainer: '#e8e8e8',
    error: '#ffb4ab',
    onError: '#5c1109',
    inverseSurface: '#e8e8e8',
    inverseOnSurface: '#141414',
    scrim: 'rgba(0, 0, 0, 0.50)',
    navIdle: 'rgba(242, 242, 242, 0.55)',
    navHover: 'rgba(242, 242, 242, 0.92)',
    stateHover: 'rgba(255, 255, 255, 0.08)',
    statePress: 'rgba(255, 255, 255, 0.14)',
    elev1: '0 1px 3px rgba(0, 0, 0, 0.45)',
    elev2: '0 4px 14px rgba(0, 0, 0, 0.50)',
    elev3: '0 14px 36px rgba(0, 0, 0, 0.55)',
    containerBase: '#1a1a1a'
  },
  light: {
    colorMode: 'light',
    surface: '#ffffff',
    surfaceLow: '#f6f6f6',
    surfaceC: '#efefef',
    surfaceHigh: '#e6e6e6',
    surfaceHighest: '#dcdcdc',
    onSurface: '#141414',
    onSurfaceVariant: '#6f6f6f',
    outline: '#7a7a7a',
    outlineVariant: 'rgba(0, 0, 0, 0.14)',
    secondaryContainer: '#d9d9d9',
    onSecondaryContainer: '#1d1d1d',
    error: '#b3261e',
    onError: '#ffffff',
    inverseSurface: '#1d1d1d',
    inverseOnSurface: '#f0f0f0',
    scrim: 'rgba(0, 0, 0, 0.35)',
    navIdle: 'rgba(20, 20, 20, 0.60)',
    navHover: 'rgba(20, 20, 20, 0.95)',
    stateHover: 'rgba(0, 0, 0, 0.06)',
    statePress: 'rgba(0, 0, 0, 0.12)',
    elev1: '0 1px 3px rgba(0, 0, 0, 0.10)',
    elev2: '0 4px 14px rgba(0, 0, 0, 0.12)',
    elev3: '0 14px 36px rgba(0, 0, 0, 0.16)',
    containerBase: '#ffffff'
  }
}

// ── M3E 静态 token（形状阶梯 / 动效 / 字阶 / cookie mask；与主题无关） ──
const M3E_STATIC_VARS: Record<string, string> = {
  // M3E 形状阶梯（corner scale）
  '--shape-xs': '8px',
  '--shape-sm': '12px',
  '--shape-md': '16px',
  '--shape-lg': '28px',
  '--shape-xl': '36px',
  '--shape-full': '999px',
  '--border-radius': '12px',
  // M3E 动效（emphasized 曲线 + 弹簧过冲；108 无 linear()，用 cubic-bezier）
  '--ease-emphasized': 'cubic-bezier(0.2, 0, 0, 1)',
  '--ease-standard': 'cubic-bezier(0.4, 0, 0.2, 1)',
  '--ease-spring': 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  '--dur-short': '200ms',
  '--dur-med': '350ms',
  '--dur-long': '500ms',
  // M3E 签名形状：cookie（12 齿贝形）——SVG mask 圆并集，用于字母头像等圆形件
  '--mask-cookie':
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Cg fill='%23fff'%3E%3Ccircle cx='50' cy='50' r='41'/%3E%3Ccircle cx='91' cy='50' r='12'/%3E%3Ccircle cx='86.4' cy='71' r='12'/%3E%3Ccircle cx='71' cy='86.4' r='12'/%3E%3Ccircle cx='50' cy='91' r='12'/%3E%3Ccircle cx='29' cy='86.4' r='12'/%3E%3Ccircle cx='13.6' cy='71' r='12'/%3E%3Ccircle cx='9' cy='50' r='12'/%3E%3Ccircle cx='13.6' cy='29' r='12'/%3E%3Ccircle cx='29' cy='13.6' r='12'/%3E%3Ccircle cx='50' cy='9' r='12'/%3E%3Ccircle cx='71' cy='13.6' r='12'/%3E%3Ccircle cx='86.4' cy='29' r='12'/%3E%3C/g%3E%3C/svg%3E\")"
}

// 由强调色衍生 primary 链（容器色 = 强调色 × 容器基底调和）
function primaryVars(s: M3Surfaces, accent: string): Record<string, string> {
  const isDark = s.colorMode === 'dark'
  const mix = (b: string, w: number) => mixColor(accent, b, w)
  const container = isDark ? mix(s.containerBase, 0.3) : mix(s.containerBase, 0.16)
  const onContainer = isDark ? mix('#ffffff', 0.45) : mix('#000000', 0.45)
  return {
    '--primary': accent,
    '--on-primary': '#ffffff',
    '--primary-container': container,
    '--on-primary-container': onContainer
  }
}

// 组装完整 :root 变量（色彩角色 + 强调色链 + 静态 token）
function rootVars(s: M3Surfaces, accent: string): Record<string, string> {
  const v: Record<string, string> = {
    '--surface': s.surface,
    '--surface-low': s.surfaceLow,
    '--surface-c': s.surfaceC,
    '--surface-high': s.surfaceHigh,
    '--surface-highest': s.surfaceHighest,
    '--on-surface': s.onSurface,
    '--on-surface-variant': s.onSurfaceVariant,
    '--outline': s.outline,
    '--outline-variant': s.outlineVariant,
    '--secondary-container': s.secondaryContainer,
    '--on-secondary-container': s.onSecondaryContainer,
    '--error': s.error,
    '--on-error': s.onError,
    '--inverse-surface': s.inverseSurface,
    '--inverse-on-surface': s.inverseOnSurface,
    '--scrim': s.scrim,
    '--nav-idle': s.navIdle,
    '--nav-hover': s.navHover,
    '--state-hover': s.stateHover,
    '--state-press': s.statePress,
    '--elev-1': s.elev1,
    '--elev-2': s.elev2,
    '--elev-3': s.elev3,
    ...primaryVars(s, accent),
    // 兼容变量层（组件多处引用 --pbox-*；语义映射到 M3 角色）
    '--pbox-accent': accent,
    '--pbox-accent-soft': hexToRgba(accent, 0.35),
    '--pbox-edge': s.outlineVariant,
    '--pbox-bg-bar': s.surfaceC,
    '--pbox-bg-sidebar': s.surfaceLow,
    '--pbox-overlay': s.scrim,
    '--pbox-indicator': accent,
    '--pbox-nav-active': s.colorMode === 'dark' ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.70)',
    '--pbox-nav-active-ring':
      s.colorMode === 'dark' ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.10)',
    ...M3E_STATIC_VARS
  }
  return v
}

// 构建基础样式 + 通用动画 keyframes（所有主题都有）
// v2.1.0 动效原则：平滑 ease-out、不过冲、不闪烁——去除"廉价感"的过冲弹簧与流光扫光
function makeStyles(s: M3Surfaces, accent: string) {
  return {
    global: {
      ':root': rootVars(s, accent),
      body: {
        overflow: 'hidden'
      },
      '#root': { height: '100vh' },
      // v2.3.0：主题化细滚动条（中性灰，悬浮加深）
      '::-webkit-scrollbar': {
        width: '10px',
        height: '10px'
      },
      '::-webkit-scrollbar-track': {
        background: 'transparent'
      },
      '::-webkit-scrollbar-thumb': {
        background: 'rgba(128, 138, 158, 0.32)',
        borderRadius: '8px',
        border: '2px solid transparent',
        backgroundClip: 'padding-box'
      },
      '::-webkit-scrollbar-thumb:hover': {
        background: 'rgba(128, 138, 158, 0.55)',
        border: '2px solid transparent',
        backgroundClip: 'padding-box'
      },
      '::-webkit-scrollbar-corner': {
        background: 'transparent'
      },
      // v2.3.0：键盘焦点可见性（无障碍；鼠标点击不触发）
      ':focus-visible': {
        outline: '2px solid var(--primary)',
        outlineOffset: '2px'
      },
      // v2.3.0：统一平滑过渡（替代过冲贝塞尔，观感更沉稳）
      '.chakra-button, a, [role="button"]': {
        transition:
          'color .18s ease, background-color .18s ease, border-color .18s ease, opacity .18s ease'
      },
      // ═══ 色调面体系（M3E：surface 分层卡替代玻璃材质）═══
      // .pbox-glass / .pbox-lite 类名保留（组件 DOM 零改动），语义重定义为 M3 色调面：
      // 卡 = surfaceContainer + 大圆角 + 海拔阴影；lite = surfaceContainerHigh 小件。
      '.pbox-glass': {
        position: 'relative',
        background: 'var(--surface-c)',
        border: '1px solid var(--outline-variant)',
        borderRadius: 'var(--shape-lg)',
        boxShadow: 'var(--elev-1)',
        transition:
          'box-shadow var(--dur-short) var(--ease-emphasized), border-color var(--dur-short) var(--ease-emphasized), background-color var(--dur-short) var(--ease-emphasized)'
      },
      '.pbox-glass > *': {
        position: 'relative',
        zIndex: 1
      },
      // 卡片 hover 微浮（M3E 海拔升级：投影抬升；触屏不粘住）
      '@media (hover: hover)': {
        '.pbox-glass.hoverable:hover': {
          background: 'var(--surface-high)',
          boxShadow: 'var(--elev-2)'
        }
      },
      // M3 发丝分隔线（两端淡出的渐变线）
      '.pbox-hairline': {
        height: '1px',
        border: 'none',
        background:
          'linear-gradient(90deg, transparent, var(--outline-variant) 18%, var(--outline-variant) 82%, transparent)'
      },
      // 形变微动效（v2.4.0：悬停轻浮）
      '.pbox-morph': {
        transition:
          'transform .22s ease-out, box-shadow .28s ease, background-color .18s ease, border-color .18s ease'
      },
      '.pbox-morph:hover': {
        transform: 'translateY(-2px)'
      },
      // 侧栏导航悬停胶囊（非激活项）
      '.pbox-nav-item': {
        transition: 'background-color .18s ease, color .18s ease'
      },
      '.pbox-nav-item:not(.pbox-nav-item-active):hover': {
        background: 'var(--state-hover)'
      },
      // M3 遮光幕（弹窗）
      '.pbox-modal-overlay': {
        background: 'var(--scrim)'
      },
      '.pbox-modal-panel': {
        borderRadius: 'var(--shape-lg)',
        border: '1px solid var(--outline-variant)',
        boxShadow: 'var(--elev-3)',
        background: 'var(--surface-high)',
        overflow: 'hidden',
        position: 'relative'
      },
      // 下拉刷新 M3 色调小圆盘
      '.pbox-ptr-disc': {
        position: 'absolute',
        left: '50%',
        top: 0,
        width: '68px',
        height: '68px',
        marginLeft: '-34px',
        borderRadius: '9999px',
        background: 'var(--surface-high)',
        border: '1px solid var(--outline-variant)',
        boxShadow: 'var(--elev-2)',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        willChange: 'transform, opacity'
      },
      // 刷新成功扩散波纹
      '.pbox-ptr-ring': {
        position: 'absolute',
        inset: 0,
        borderRadius: '9999px',
        border: '2px solid var(--primary)',
        pointerEvents: 'none',
        animation: 'pboxRippleRing 0.6s ease-out forwards'
      },
      '@keyframes pboxRippleRing': {
        '0%': { transform: 'scale(0.4)', opacity: '0.9' },
        '100%': { transform: 'scale(2.3)', opacity: '0' }
      }
    }
  }
}

// 主题工厂：强调色两主题均可自定义
// Chakra v2 返回 Theme；本函数额外注入 semanticTokens/global keyframes 等扩展。
// 合并时以对象展开方式绕过 strict 约束；运行时完全兼容 Theme 接口。
export function buildTheme(themeKey: ThemeKey, accent: string): Theme {
  const s = SURFACES[themeKey]
  const effectiveAccent = accent
  const baseStyles = makeStyles(s, effectiveAccent)
  // body 背景恒主题固有色（M3E：干净纯色，无光晕/无光斑）
  const bodyOverride = { body: { overflow: 'hidden', background: s.surface } }

  const config = {
    config: { initialColorMode: s.colorMode, useSystemColorMode: false },
    colors: { brand: accentScale(effectiveAccent) },
    // v2.1.0：系统中文字体栈（替代 Chakra 默认，避免跨平台观感漂移）
    fonts: {
      heading:
        '"Segoe UI", "Microsoft YaHei", "PingFang SC", "Noto Sans SC", system-ui, sans-serif',
      body: '"Segoe UI", "Microsoft YaHei", "PingFang SC", "Noto Sans SC", system-ui, sans-serif'
    },
    semanticTokens: {
      colors: {
        // M3 色调面（卡/面板/输入框全走 surface 分层）
        appbg: { default: s.surface },
        panel: { default: s.surfaceC },
        panelstrong: { default: s.surfaceHigh },
        pborder: { default: s.outlineVariant },
        hoverbg: { default: s.stateHover },
        sidebarbg: { default: s.surfaceLow },
        barbg: { default: s.surfaceC },
        ptext: { default: s.onSurface },
        ptextmuted: { default: s.onSurfaceVariant },
        pinput: { default: s.surfaceHigh },
        pprimary: { default: effectiveAccent },
        pprimarymuted: { default: mixColor(effectiveAccent, s.onSurfaceVariant, 0.4) }
      }
    },
    styles: {
      global: {
        ...baseStyles.global,
        ...bodyOverride
      }
    }
  }

  return extendTheme(config) as unknown as Theme
}
