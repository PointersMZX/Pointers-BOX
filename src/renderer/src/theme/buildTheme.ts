// ═══════════════════════════════════════════════════════════════════
// Pointers-BOX · Material 3 Expressive 主题（v2.8.0 界面重写）
// 设计参考：D:\Agent\example\m3e-canvas-1.0.0
// ・色彩：schemeFromAccent() 由强调色生成 M3 全角色（primary/secondary/tertiary +
//   surface 容器阶梯）；深色纯黑、浅色纯白基底保持 v2.7.0 定案。
// ・形状：M3 shape scale（xs 4 / sm 8 / md 12 / lg 16 / xl 28 / full）。
// ・字阶 / 动效 / 状态层：M3E typescale、emphasized 曲线、hover/press 状态层。
// ・组件类：.m3-btn / .m3-iconbtn / .m3-card / .m3-chip / .m3-textfield /
//   .m3-fab / .m3-searchbar / .m3-segmented / .m3-dialog-* / .m3-topbar /
//   .m3-listitem（组件层 components/m3/* 消费）。
// 兼容层：.pbox-glass 等旧类名保留（语义= M3 色调面卡）。
// Win7 Chromium 108 兼容：全部 hex/rgba 字面量，不用 color-mix/oklch/linear()。
// ═══════════════════════════════════════════════════════════════════
import { extendTheme, type Theme } from '@chakra-ui/react'
import { accentScale, DEFAULT_ACCENT, type ThemeKey } from '../../../shared/theme'
import { accentSoft, M3_MOTION, M3_SHAPE, schemeFromAccent, type M3Scheme } from './m3e'

// ── 静态 token（形状阶梯 / 动效 / 状态层；与主题无关） ──────────────
const M3E_STATIC_VARS: Record<string, string> = {
  // M3 shape scale
  '--shape-xs': M3_SHAPE.xs,
  '--shape-sm': M3_SHAPE.sm,
  '--shape-md': M3_SHAPE.md,
  '--shape-lg': M3_SHAPE.lg,
  '--shape-xl': M3_SHAPE.xl,
  '--shape-full': M3_SHAPE.full,
  '--border-radius': M3_SHAPE.md,
  // M3E 动效（emphasized 曲线；108 无 linear()，用 cubic-bezier）
  '--ease-emphasized': M3_MOTION.emphasized,
  '--ease-emphasized-accel': M3_MOTION.emphasizedAccel,
  '--ease-standard': M3_MOTION.standard,
  '--ease-spring': 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  '--dur-short': M3_MOTION.durShort,
  '--dur-med': M3_MOTION.durMedium,
  '--dur-long': M3_MOTION.durLong,
  // 状态层（M3 state layers：hover 8% / press 12%）
  '--state-opacity': '0.08',
  '--state-opacity-press': '0.12',
  // 禁用态（M3 disabled：内容 38%、容器 12%）
  '--disabled-content': '0.38',
  // M3E 签名形状：cookie（12 齿贝形）——SVG mask 圆并集，用于字母头像
  '--mask-cookie':
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Cg fill='%23fff'%3E%3Ccircle cx='50' cy='50' r='41'/%3E%3Ccircle cx='91' cy='50' r='12'/%3E%3Ccircle cx='86.4' cy='71' r='12'/%3E%3Ccircle cx='71' cy='86.4' r='12'/%3E%3Ccircle cx='50' cy='91' r='12'/%3E%3Ccircle cx='29' cy='86.4' r='12'/%3E%3Ccircle cx='13.6' cy='71' r='12'/%3E%3Ccircle cx='9' cy='50' r='12'/%3E%3Ccircle cx='13.6' cy='29' r='12'/%3E%3Ccircle cx='29' cy='13.6' r='12'/%3E%3Ccircle cx='50' cy='9' r='12'/%3E%3Ccircle cx='71' cy='13.6' r='12'/%3E%3Ccircle cx='86.4' cy='29' r='12'/%3E%3C/g%3E%3C/svg%3E\")"
}

// 组装完整 :root 变量（色彩角色 + 强调色链 + 静态 token）
function rootVars(s: M3Scheme, accent: string): Record<string, string> {
  const v: Record<string, string> = {
    // 中性面（M3 surface 容器阶梯；兼容旧名 --surface-low/-c/-high/-highest）
    '--surface': s.surface,
    '--surface-lowest': s.surfaceContainerLowest,
    '--surface-container-low': s.surfaceContainerLow,
    '--surface-container': s.surfaceContainer,
    '--surface-container-high': s.surfaceContainerHigh,
    '--surface-container-highest': s.surfaceContainerHighest,
    '--surface-low': s.surfaceContainerLow,
    '--surface-c': s.surfaceContainer,
    '--surface-high': s.surfaceContainerHigh,
    '--surface-highest': s.surfaceContainerHighest,
    '--on-surface': s.onSurface,
    '--on-surface-variant': s.onSurfaceVariant,
    '--outline': s.outline,
    '--outline-variant': s.outlineVariant,
    // primary
    '--primary': s.primary,
    '--on-primary': s.onPrimary,
    '--primary-container': s.primaryContainer,
    '--on-primary-container': s.onPrimaryContainer,
    '--inverse-primary': s.inversePrimary,
    // secondary
    '--secondary': s.secondary,
    '--on-secondary': s.onSecondary,
    '--secondary-container': s.secondaryContainer,
    '--on-secondary-container': s.onSecondaryContainer,
    // tertiary
    '--tertiary': s.tertiary,
    '--on-tertiary': s.onTertiary,
    '--tertiary-container': s.tertiaryContainer,
    '--on-tertiary-container': s.onTertiaryContainer,
    // inverse / scrim / error
    '--inverse-surface': s.inverseSurface,
    '--inverse-on-surface': s.inverseOnSurface,
    '--scrim': s.scrim,
    '--error': s.error,
    '--on-error': s.onError,
    '--error-container': s.errorContainer,
    '--on-error-container': s.onErrorContainer,
    // 状态层 / 海拔
    '--nav-idle': s.dark ? 'rgba(242, 242, 242, 0.55)' : 'rgba(20, 20, 20, 0.60)',
    '--nav-hover': s.dark ? 'rgba(242, 242, 242, 0.92)' : 'rgba(20, 20, 20, 0.95)',
    '--state-hover': s.stateHover,
    '--state-press': s.statePress,
    '--elev-1': s.elev1,
    '--elev-2': s.elev2,
    '--elev-3': s.elev3,
    // 兼容变量层（旧组件仍引用 --pbox-*；语义映射到 M3 角色）
    '--pbox-accent': accent,
    '--pbox-accent-soft': accentSoft(accent, s.dark),
    '--pbox-edge': s.outlineVariant,
    '--pbox-bg-bar': s.surfaceContainer,
    '--pbox-bg-sidebar': s.surfaceContainerLow,
    '--pbox-overlay': s.scrim,
    '--pbox-indicator': s.secondaryContainer,
    '--pbox-nav-active': s.secondaryContainer,
    '--pbox-nav-active-ring': s.outlineVariant,
    '--pbox-nav-active-fg': s.onSecondaryContainer,
    ...M3E_STATIC_VARS
  }
  return v
}

// 构建基础样式 + 通用动画 keyframes（所有主题都有）
function makeStyles(s: M3Scheme, accent: string) {
  return {
    global: {
      ':root': rootVars(s, accent),
      html: { height: '100%' },
      body: {
        overflow: 'hidden',
        background: s.surface,
        color: s.onSurface
      },
      '#root': { height: '100vh' },
      // 主题化细滚动条
      '::-webkit-scrollbar': { width: '10px', height: '10px' },
      '::-webkit-scrollbar-track': { background: 'transparent' },
      '::-webkit-scrollbar-thumb': {
        background: s.dark ? 'rgba(255, 255, 255, 0.18)' : 'rgba(0, 0, 0, 0.18)',
        borderRadius: '8px',
        border: '2px solid transparent',
        backgroundClip: 'padding-box'
      },
      '::-webkit-scrollbar-thumb:hover': {
        background: s.dark ? 'rgba(255, 255, 255, 0.30)' : 'rgba(0, 0, 0, 0.32)',
        border: '2px solid transparent',
        backgroundClip: 'padding-box'
      },
      '::-webkit-scrollbar-corner': { background: 'transparent' },
      // 键盘焦点可见性（无障碍；鼠标点击不触发）
      ':focus-visible': { outline: '2px solid var(--primary)', outlineOffset: '2px' },
      // 统一平滑过渡
      '.chakra-button, a, [role="button"]': {
        transition: 'color .18s ease, background-color .18s ease, border-color .18s ease, opacity .18s ease'
      },
      // ═══ 色调面体系（M3E：surface 分层卡）═══
      // .pbox-glass / .pbox-lite 类名保留（语义= M3 elevated card：surfaceContainer + 大圆角 + 海拔投影）
      '.pbox-glass': {
        position: 'relative',
        background: s.surfaceContainer,
        border: `1px solid ${s.outlineVariant}`,
        borderRadius: 'var(--shape-lg)',
        boxShadow: 'var(--elev-1)',
        transition:
          'box-shadow var(--dur-short) var(--ease-emphasized), border-color var(--dur-short) var(--ease-emphasized), background-color var(--dur-short) var(--ease-emphasized)'
      },
      '.pbox-glass > *': { position: 'relative', zIndex: 1 },
      '@media (hover: hover)': {
        '.pbox-glass.hoverable:hover': {
          background: s.surfaceContainerHigh,
          boxShadow: 'var(--elev-2)'
        },
        '.m3-btn:hover::after': { opacity: 0.08 },
        '.m3-iconbtn:hover::after': { opacity: 0.08 },
        '.m3-card-interactive:hover': { boxShadow: 'var(--elev-2)', background: s.surfaceContainerHigh },
        '.m3-chip:hover::after': { opacity: 0.08 },
        '.m3-fab:hover::after': { opacity: 0.08 },
        '.m3-listitem:hover': { background: 'var(--state-hover)' }
      },
      // M3 发丝分隔线（两端淡出的渐变线）
      '.pbox-hairline': {
        height: '1px',
        border: 'none',
        background: `linear-gradient(90deg, transparent, ${s.outlineVariant} 18%, ${s.outlineVariant} 82%, transparent)`
      },
      '.pbox-morph': {
        transition:
          'transform .22s var(--ease-emphasized), box-shadow .28s ease, background-color .18s ease, border-color .18s ease'
      },
      '.pbox-morph:hover': { transform: 'translateY(-1px)' },
      // 侧栏/列表导航悬停
      '.pbox-nav-item': { transition: 'background-color .18s ease, color .18s ease' },
      '.pbox-nav-item:not(.pbox-nav-item-active):hover': { background: 'var(--state-hover)' },
      // M3 遮光幕（弹窗）
      '.pbox-modal-overlay': { background: 'var(--scrim)' },
      // M3E 对话框面板：surfaceContainerHigh + 28 圆角 + 海拔 3（无描边）
      '.pbox-modal-panel': {
        borderRadius: 'var(--shape-xl)',
        border: 'none',
        boxShadow: 'var(--elev-3)',
        background: s.surfaceContainerHigh,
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
        background: s.surfaceContainerHigh,
        border: `1px solid ${s.outlineVariant}`,
        boxShadow: 'var(--elev-2)',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        willChange: 'transform, opacity'
      },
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
      },
      '@keyframes m3Spin': { to: { transform: 'rotate(360deg)' } },
      '@keyframes m3Pop': {
        '0%': { transform: 'scale(0.92)', opacity: '0.6' },
        '100%': { transform: 'scale(1)', opacity: '1' }
      },

      // ═══════════════════════════════════════════════════════════
      // M3E 组件类（components/m3/* 消费；状态层用 ::after 当前色叠层）
      // ═══════════════════════════════════════════════════════════
      // —— 按钮 ——
      '.m3-btn': {
        position: 'relative',
        overflow: 'hidden',
        isolation: 'isolate',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        borderRadius: '999px',
        fontWeight: 600,
        lineHeight: 1.2,
        whiteSpace: 'nowrap',
        cursor: 'pointer',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        border: 'none',
        background: 'transparent',
        color: s.primary,
        padding: '0 16px',
        height: '40px',
        fontSize: '14px',
        transition:
          'background-color var(--dur-short) var(--ease-emphasized), box-shadow var(--dur-short) var(--ease-emphasized), color var(--dur-short) var(--ease-emphasized), transform 120ms var(--ease-emphasized)'
      },
      '.m3-btn::after': {
        content: '""',
        position: 'absolute',
        inset: 0,
        zIndex: -1,
        background: 'currentColor',
        opacity: 0,
        transition: 'opacity .15s ease',
        pointerEvents: 'none'
      },
      '.m3-btn:active': { transform: 'scale(0.97)' },
      '.m3-btn:active::after': { opacity: 0.12 },
      '.m3-btn:disabled': { opacity: 0.38, cursor: 'not-allowed', transform: 'none' },
      '.m3-btn:disabled::after': { opacity: 0 },
      '.m3-btn-xs': { height: '32px', padding: '0 12px', fontSize: '13px', gap: '6px' },
      '.m3-btn-s': { height: '40px', padding: '0 16px', fontSize: '14px' },
      '.m3-btn-m': { height: '48px', padding: '0 24px', fontSize: '15px', gap: '10px' },
      '.m3-btn-l': { height: '56px', padding: '0 28px', fontSize: '16px', gap: '10px' },
      '.m3-btn-filled': { background: s.primary, color: s.onPrimary, boxShadow: 'var(--elev-1)' },
      '.m3-btn-tonal': { background: s.secondaryContainer, color: s.onSecondaryContainer },
      '.m3-btn-outlined': { background: 'transparent', color: s.primary, boxShadow: `inset 0 0 0 1px ${s.outlineVariant}` },
      '.m3-btn-elevated': { background: s.surfaceContainer, color: s.primary, boxShadow: 'var(--elev-1)' },
      '.m3-btn-text': { background: 'transparent', color: s.primary },
      '.m3-btn-danger': { background: s.error, color: s.onError },
      '.m3-btn-danger-tonal': { background: s.errorContainer, color: s.onErrorContainer },

      // —— 图标按钮 ——
      '.m3-iconbtn': {
        position: 'relative',
        overflow: 'hidden',
        isolation: 'isolate',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        width: '40px',
        height: '40px',
        borderRadius: '999px',
        border: 'none',
        background: 'transparent',
        color: s.onSurfaceVariant,
        cursor: 'pointer',
        transition:
          'background-color var(--dur-short) var(--ease-emphasized), color var(--dur-short) var(--ease-emphasized), transform 120ms var(--ease-emphasized)'
      },
      '.m3-iconbtn::after': {
        content: '""',
        position: 'absolute',
        inset: 0,
        zIndex: -1,
        background: 'currentColor',
        opacity: 0,
        transition: 'opacity .15s ease',
        pointerEvents: 'none'
      },
      '.m3-iconbtn:active': { transform: 'scale(0.92)' },
      '.m3-iconbtn:active::after': { opacity: 0.12 },
      '.m3-iconbtn:disabled': { opacity: 0.38, cursor: 'not-allowed' },
      '.m3-iconbtn-xs': { width: '28px', height: '28px' },
      '.m3-iconbtn-s': { width: '36px', height: '36px' },
      '.m3-iconbtn-m': { width: '40px', height: '40px' },
      '.m3-iconbtn-l': { width: '48px', height: '48px' },
      '.m3-iconbtn-filled': { background: s.primary, color: s.onPrimary },
      '.m3-iconbtn-tonal': { background: s.secondaryContainer, color: s.onSecondaryContainer },
      '.m3-iconbtn-outlined': { boxShadow: `inset 0 0 0 1px ${s.outlineVariant}`, color: s.onSurfaceVariant },
      '.m3-iconbtn-standard': { color: s.onSurfaceVariant },

      // —— 卡片（elevated / filled / outlined）——
      '.m3-card': {
        position: 'relative',
        background: s.surfaceContainerLow,
        border: 'none',
        borderRadius: 'var(--shape-lg)',
        boxShadow: 'var(--elev-1)',
        transition:
          'box-shadow var(--dur-short) var(--ease-emphasized), background-color var(--dur-short) var(--ease-emphasized), transform .2s var(--ease-emphasized)'
      },
      '.m3-card-filled': { background: s.surfaceContainerHighest, boxShadow: 'none' },
      '.m3-card-outlined': { background: 'transparent', boxShadow: 'none', border: `1px solid ${s.outlineVariant}` },
      '.m3-card-sm': { borderRadius: 'var(--shape-md)' },
      '.m3-card-md': { borderRadius: 'var(--shape-lg)' },
      '.m3-card-lg': { borderRadius: 'var(--shape-xl)' },
      '.m3-card-interactive': { cursor: 'pointer' },
      '.m3-card-interactive:active': { transform: 'scale(0.99)' },

      // —— 筛选芯片 ——
      '.m3-chip': {
        position: 'relative',
        overflow: 'hidden',
        isolation: 'isolate',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        flexShrink: 0,
        height: '32px',
        padding: '0 12px',
        borderRadius: '8px',
        border: 'none',
        background: 'transparent',
        color: s.onSurfaceVariant,
        boxShadow: `inset 0 0 0 1px ${s.outlineVariant}`,
        fontSize: '13px',
        fontWeight: 500,
        cursor: 'pointer',
        whiteSpace: 'nowrap',
        transition:
          'background-color var(--dur-short) var(--ease-emphasized), color var(--dur-short) var(--ease-emphasized), box-shadow var(--dur-short) var(--ease-emphasized)'
      },
      '.m3-chip::after': {
        content: '""',
        position: 'absolute',
        inset: 0,
        zIndex: -1,
        background: 'currentColor',
        opacity: 0,
        transition: 'opacity .15s ease',
        pointerEvents: 'none'
      },
      '.m3-chip:active::after': { opacity: 0.12 },
      '.m3-chip-selected': {
        background: s.secondaryContainer,
        color: s.onSecondaryContainer,
        boxShadow: 'none'
      },
      '.m3-chip-selected::after': { background: s.onSecondaryContainer },

      // —— 文本框（M3 filled text field）——
      '.m3-textfield': {
        width: '100%',
        height: '52px',
        padding: '0 16px',
        borderRadius: '12px 12px 0 0',
        background: s.surfaceContainerHighest,
        border: 'none',
        borderBottom: `1px solid ${s.outline}`,
        color: s.onSurface,
        fontSize: '15px',
        fontFamily: 'inherit',
        outline: 'none',
        transition:
          'border-color var(--dur-short) var(--ease-emphasized), background-color var(--dur-short) var(--ease-emphasized), box-shadow var(--dur-short) var(--ease-emphasized)'
      },
      '.m3-textfield::placeholder': { color: s.onSurfaceVariant, opacity: 0.8 },
      '.m3-textfield:focus': { borderBottom: `2px solid ${s.primary}`, paddingBottom: '1px' },
      '.m3-textfield:disabled': { opacity: 0.38, cursor: 'not-allowed' },
      '.m3-textfield-sm': { height: '44px', fontSize: '14px' },
      '.m3-textfield-error': { borderBottom: `2px solid ${s.error}` },

      // —— FAB ——
      '.m3-fab': {
        position: 'relative',
        overflow: 'hidden',
        isolation: 'isolate',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '10px',
        height: '56px',
        minWidth: '56px',
        padding: '0 16px',
        borderRadius: '16px',
        border: 'none',
        background: s.primaryContainer,
        color: s.onPrimaryContainer,
        boxShadow: 'var(--elev-3)',
        fontSize: '15px',
        fontWeight: 600,
        cursor: 'pointer',
        transition:
          'background-color var(--dur-short) var(--ease-emphasized), box-shadow var(--dur-short) var(--ease-emphasized), transform 140ms var(--ease-emphasized)'
      },
      '.m3-fab::after': {
        content: '""',
        position: 'absolute',
        inset: 0,
        zIndex: -1,
        background: 'currentColor',
        opacity: 0,
        transition: 'opacity .15s ease',
        pointerEvents: 'none'
      },
      '.m3-fab:active': { transform: 'scale(0.95)' },
      '.m3-fab:active::after': { opacity: 0.12 },
      '.m3-fab-filled': { background: s.primary, color: s.onPrimary },
      '.m3-fab-sm': { height: '40px', minWidth: '40px', padding: '0 12px', borderRadius: '12px', fontSize: '13px', gap: '8px' },

      // —— 搜索栏 ——
      '.m3-searchbar': {
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        height: '56px',
        padding: '0 16px',
        borderRadius: '999px',
        background: s.surfaceContainerHigh,
        border: 'none',
        color: s.onSurface,
        transition: 'box-shadow var(--dur-short) var(--ease-emphasized), background-color var(--dur-short) var(--ease-emphasized)'
      },
      '.m3-searchbar:focus-within': { boxShadow: 'var(--elev-2)' },
      '.m3-searchbar input': {
        flex: 1,
        minWidth: 0,
        background: 'transparent',
        border: 'none',
        outline: 'none',
        color: s.onSurface,
        fontSize: '15px',
        fontFamily: 'inherit',
        height: '100%'
      },
      '.m3-searchbar input::placeholder': { color: s.onSurfaceVariant, opacity: 0.85 },

      // —— 分段按钮（M3 segmented button）——
      '.m3-segmented': {
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'stretch',
        height: '40px',
        padding: '0',
        borderRadius: '999px',
        border: `1px solid ${s.outlineVariant}`,
        background: 'transparent',
        overflow: 'hidden'
      },
      '.m3-segmented-item': {
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '6px',
        padding: '0 14px',
        minWidth: '64px',
        background: 'transparent',
        border: 'none',
        color: s.onSurfaceVariant,
        fontSize: '13px',
        fontWeight: 500,
        cursor: 'pointer',
        transition: 'color var(--dur-short) var(--ease-emphasized)'
      },
      '.m3-segmented-item + .m3-segmented-item': { borderLeft: `1px solid ${s.outlineVariant}` },
      '.m3-segmented-ind': {
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: 0,
        zIndex: 0,
        background: s.secondaryContainer,
        pointerEvents: 'none'
      },
      '.m3-segmented-item > *': { position: 'relative', zIndex: 1 },
      '.m3-segmented-item-selected': { color: s.onSecondaryContainer, fontWeight: 600 },

      // —— 顶栏 ——
      '.m3-topbar': {
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        minHeight: '56px',
        padding: '0 24px',
        flexWrap: 'wrap'
      },
      '.m3-topbar-title': {
        fontSize: '22px',
        lineHeight: '28px',
        fontWeight: 600,
        color: s.onSurface,
        letterSpacing: '0.01em'
      },
      '.m3-topbar-sub': { fontSize: '13px', color: s.onSurfaceVariant, lineHeight: '20px' },

      // —— 列表项 ——
      '.m3-listitem': {
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
        minHeight: '64px',
        padding: '10px 16px',
        borderRadius: 'var(--shape-md)',
        background: 'transparent',
        border: 'none',
        color: s.onSurface,
        textAlign: 'left',
        width: '100%',
        transition: 'background-color var(--dur-short) var(--ease-emphasized)'
      },

      // —— 导航轨（M3E navigation rail）——
      '.m3-rail': {
        width: '96px',
        flexShrink: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        paddingTop: '12px',
        gap: '12px',
        background: s.surfaceContainerLow,
        borderRight: `1px solid ${s.outlineVariant}`
      },
      '.m3-rail-item': {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '4px',
        width: '72px',
        background: 'transparent',
        border: 'none',
        padding: 0,
        cursor: 'pointer',
        color: s.onSurfaceVariant
      },
      '.m3-rail-ind': {
        width: '56px',
        height: '32px',
        borderRadius: '16px',
        display: 'grid',
        placeItems: 'center',
        background: 'transparent',
        transition: 'background-color 160ms var(--ease-emphasized), color 160ms var(--ease-emphasized)'
      },
      '.m3-rail-item[aria-current="page"] .m3-rail-ind': {
        background: s.secondaryContainer,
        color: s.onSecondaryContainer
      },
      '.m3-rail-label': { fontSize: '11px', lineHeight: '16px', fontWeight: 500, maxWidth: '72px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      '.m3-rail-item[aria-current="page"] .m3-rail-label': { fontWeight: 700, color: s.onSurface },

      // —— 导航栏（M3E navigation bar；悬浮胶囊）——
      '.m3-navbar': {
        position: 'fixed',
        left: '14px',
        right: '14px',
        bottom: '10px',
        zIndex: 1200,
        borderRadius: '999px',
        background: s.surfaceContainer,
        border: `1px solid ${s.outlineVariant}`,
        boxShadow: 'var(--elev-2)'
      },
      '.m3-navbar-item': {
        position: 'relative',
        zIndex: 1,
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '3px',
        padding: '6px 4px',
        minHeight: '48px',
        background: 'transparent',
        border: 'none',
        color: s.onSurfaceVariant,
        cursor: 'pointer',
        fontSize: '10px',
        fontWeight: 500,
        lineHeight: 1.2
      },
      '.m3-navbar-item[aria-current="page"]': { color: s.onSecondaryContainer, fontWeight: 700 },
      '.m3-navbar-ind': {
        position: 'absolute',
        top: '6px',
        left: 0,
        width: '32px',
        height: '30px',
        borderRadius: '999px',
        background: s.secondaryContainer,
        pointerEvents: 'none',
        zIndex: 0
      },
      '.m3-navbar-icon': { display: 'grid', placeItems: 'center', width: '32px', height: '30px', position: 'relative', zIndex: 1 },

      // —— 响应式工具（M3E 窗口尺寸类：compact < 600 / medium 600–839 / expanded ≥ 840）——
      // 资源库：窄屏分类芯片条，宽屏左侧分类列表
      '.pbox-lib-side': { display: 'none' },
      '.pbox-lib-chips': { display: 'block' },
      // 版本日志内页：窄屏（安卓/手机/窄窗口）= 顶部版本芯片条 + 全宽日志整页滚动；
      // 宽屏（expanded）= 左侧版本号列表 + 右侧日志两栏
      '.pbox-log-wrap': { display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'stretch' },
      '.pbox-log-chips': {
        display: 'flex',
        gap: '8px',
        overflowX: 'auto',
        paddingBottom: '4px',
        scrollbarWidth: 'none'
      },
      '.pbox-log-list': { display: 'none' },
      '.pbox-log-content': { flex: 1, minWidth: 0 },
      '@media (min-width: 840px)': {
        '.pbox-lib-side': { display: 'block' },
        '.pbox-lib-chips': { display: 'none' },
        '.pbox-log-wrap': { flexDirection: 'row', alignItems: 'flex-start', gap: '16px' },
        '.pbox-log-list': { display: 'block' },
        '.pbox-log-chips': { display: 'none' },
        '.pbox-log-content': { maxHeight: '70vh', overflowY: 'auto' }
      },

      // —— 下拉选择（M3E select：filled 底 + 自定义箭头）——
      '.m3-select': {
        height: '44px',
        padding: '0 36px 0 14px',
        borderRadius: 'var(--shape-md)',
        background: s.surfaceContainerHighest,
        border: `1px solid ${s.outlineVariant}`,
        color: s.onSurface,
        fontSize: '14px',
        fontFamily: 'inherit',
        outline: 'none',
        cursor: 'pointer',
        WebkitAppearance: 'none',
        appearance: 'none',
        backgroundImage:
          "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%239a9a9a' stroke-width='2'><polyline points='6 9 12 15 18 9'></polyline></svg>\")",
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'right 12px center',
        backgroundSize: '14px',
        transition: 'border-color var(--dur-short) var(--ease-emphasized)'
      },
      '.m3-select:focus-visible': { borderColor: s.primary, boxShadow: `0 0 0 1px ${s.primary}` }
    }
  }
}

// Chakra 基础件覆盖（M3E 外观兜底；页面主用 components/m3/* 组件层）
function chakraComponents(s: M3Scheme): Record<string, unknown> {
  const field = {
    bg: s.surfaceContainerHighest,
    borderColor: s.outlineVariant,
    color: s.onSurface,
    borderRadius: 'var(--shape-md)',
    _placeholder: { color: s.onSurfaceVariant, opacity: 0.8 },
    _hover: { borderColor: s.outline },
    _focusVisible: { borderColor: s.primary, boxShadow: `0 0 0 1px ${s.primary}` }
  }
  return {
    Button: {
      baseStyle: { borderRadius: '999px', fontWeight: 600 },
      variants: {
        solid: {
          bg: s.primary,
          color: s.onPrimary,
          _hover: { bg: s.primary, filter: 'brightness(1.08)' },
          _active: { bg: s.primary, transform: 'scale(0.97)' }
        },
        outline: {
          borderColor: s.outlineVariant,
          color: s.onSurface,
          _hover: { bg: s.stateHover }
        },
        ghost: {
          color: s.onSurfaceVariant,
          _hover: { bg: s.stateHover },
          _active: { bg: s.statePress }
        }
      }
    },
    Input: { baseStyle: { field } },
    Textarea: { baseStyle: { ...field, borderRadius: 'var(--shape-md)' } },
    Select: { baseStyle: { field } },
    Badge: { baseStyle: { borderRadius: '999px', textTransform: 'none', fontWeight: 600 } },
    Skeleton: {
      baseStyle: {
        borderRadius: 'var(--shape-md)',
        startColor: s.dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)',
        endColor: s.dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)'
      }
    },
    Menu: {
      baseStyle: {
        list: {
          bg: s.surfaceContainerHigh,
          borderColor: s.outlineVariant,
          borderRadius: 'var(--shape-md)',
          boxShadow: 'var(--elev-2)'
        },
        item: {
          bg: 'transparent',
          color: s.onSurface,
          _hover: { bg: s.stateHover },
          _focus: { bg: s.stateHover }
        }
      }
    },
    Progress: {
      baseStyle: {
        track: { bg: s.secondaryContainer, borderRadius: '999px' },
        filledTrack: { bg: s.primary }
      }
    },
    Checkbox: {
      baseStyle: {
        control: { borderColor: s.outline, _checked: { bg: s.primary, borderColor: s.primary } }
      }
    },
    Radio: {
      baseStyle: {
        control: { borderColor: s.outline, _checked: { bg: s.primary, borderColor: s.primary } }
      }
    }
  }
}

// 主题工厂：强调色两主题均可自定义
export function buildTheme(themeKey: ThemeKey, accent: string): Theme {
  const s = schemeFromAccent(accent, themeKey === 'dark')
  const effectiveAccent = accent
  const baseStyles = makeStyles(s, effectiveAccent)
  const bodyOverride = { body: { overflow: 'hidden', background: s.surface } }

  const config = {
    config: { initialColorMode: s.dark ? ('dark' as const) : ('light' as const), useSystemColorMode: false },
    colors: { brand: accentScale(effectiveAccent) },
    components: chakraComponents(s),
    fonts: {
      heading: '"Segoe UI", "Microsoft YaHei", "PingFang SC", "Noto Sans SC", system-ui, sans-serif',
      body: '"Segoe UI", "Microsoft YaHei", "PingFang SC", "Noto Sans SC", system-ui, sans-serif'
    },
    semanticTokens: {
      colors: {
        appbg: { default: s.surface },
        panel: { default: s.surfaceContainer },
        panelstrong: { default: s.surfaceContainerHigh },
        pborder: { default: s.outlineVariant },
        hoverbg: { default: s.stateHover },
        sidebarbg: { default: s.surfaceContainerLow },
        barbg: { default: s.surfaceContainer },
        ptext: { default: s.onSurface },
        ptextmuted: { default: s.onSurfaceVariant },
        pinput: { default: s.surfaceContainerHighest },
        pprimary: { default: effectiveAccent },
        pprimarymuted: { default: s.onSurfaceVariant }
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
