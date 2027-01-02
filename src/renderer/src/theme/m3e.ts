// ═══════════════════════════════════════════════════════════════════
// Pointers-BOX · Material 3 Expressive 设计令牌（v2.8.0）
// 设计参考：D:\Agent\example\m3e-canvas-1.0.0（lib/color.ts、lib/tokens.ts）
// ・色彩：一个强调色种子 → LCH 色调法生成 primary / secondary / tertiary 全角色
//   （容器色按 M3 标准色调 L=30/90 取值，sRGB 超域自动降彩度）；
//   中性面保持 v2.7.0 定案「深色纯黑、浅色纯白」零色偏基底。
// ・形状：M3 shape scale（xs 4 / sm 8 / md 12 / lg 16 / xl 28 / full）。
// ・字阶：M3E 强调字阶（display / headline / title / body / label）。
// ・动效：emphasized 曲线 + 弹簧。
// 所有值为 hex / rgba 字面量（Win7 Chromium 108 兼容，不用 color-mix/oklch）。
// ═══════════════════════════════════════════════════════════════════
import { hexToRgb, rgbToHex, mixColor } from '../../../shared/theme'

export type M3Rgb = { r: number; g: number; b: number }

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v))

const lin = (c: number): number => {
  const v = c / 255
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
}
const gam = (v: number): number =>
  v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055

const WHITE = [0.95047, 1, 1.08883] as const
const f = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
const fInv = (t: number): number => (t > 0.2069 ? t * t * t : (t - 16 / 116) / 7.787)

export type M3Lab = { L: number; a: number; b: number }
export type M3Lch = { L: number; C: number; h: number }

export function rgbToLab(r: number, g: number, b: number): M3Lab {
  const R = lin(r)
  const G = lin(g)
  const B = lin(b)
  const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / WHITE[0]
  const y = (R * 0.2126 + G * 0.7152 + B * 0.0722) / WHITE[1]
  const z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / WHITE[2]
  const fx = f(x)
  const fy = f(y)
  const fz = f(z)
  return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) }
}

function labToRgb(lab: M3Lab): [number, number, number] | null {
  const fy = (lab.L + 16) / 116
  const fx = lab.a / 500 + fy
  const fz = fy - lab.b / 200
  const x = fInv(fx) * WHITE[0]
  const y = fInv(fy) * WHITE[1]
  const z = fInv(fz) * WHITE[2]
  const R = x * 3.2406 + y * -1.5372 + z * -0.4986
  const G = x * -0.9689 + y * 1.8758 + z * 0.0415
  const B = x * 0.0557 + y * -0.204 + z * 1.057
  const out = [R, G, B].map(gam)
  if (out.some((v) => v < -0.002 || v > 1.002)) return null
  return out.map((v) => clamp01(v) * 255) as [number, number, number]
}

export function labToLch(lab: M3Lab): M3Lch {
  const C = Math.hypot(lab.a, lab.b)
  let h = (Math.atan2(lab.b, lab.a) * 180) / Math.PI
  if (h < 0) h += 360
  return { L: lab.L, C, h }
}

/** 给定 CIE L* 色调 / 彩度 / 色相，取 sRGB 内最高可行彩度的颜色（超域逐次降彩度） */
export function tone(L: number, C: number, h: number): string {
  const rad = (h * Math.PI) / 180
  let c = C
  for (let i = 0; i < 40; i++) {
    const rgb = labToRgb({ L, a: c * Math.cos(rad), b: c * Math.sin(rad) })
    if (rgb) return rgbToHex(rgb[0], rgb[1], rgb[2])
    c *= 0.88
  }
  const rgb = labToRgb({ L, a: 0, b: 0 }) ?? [128, 128, 128]
  return rgbToHex(rgb[0], rgb[1], rgb[2])
}

/** 相对亮度（WCAG），用于在强调色上选白/黑前景 */
export function relativeLuminance(hex: string): number {
  const c = hexToRgb(hex)
  if (!c) return 0
  return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b)
}

/** 强调色上的前景色：亮色底用深字、暗色底用白字（M3 onPrimary 的对比度保证） */
export function onColorFor(bg: string): string {
  return relativeLuminance(bg) > 0.42 ? '#141414' : '#ffffff'
}

export interface M3Scheme {
  dark: boolean
  // primary
  primary: string
  onPrimary: string
  primaryContainer: string
  onPrimaryContainer: string
  inversePrimary: string
  // secondary
  secondary: string
  onSecondary: string
  secondaryContainer: string
  onSecondaryContainer: string
  // tertiary
  tertiary: string
  onTertiary: string
  tertiaryContainer: string
  onTertiaryContainer: string
  // neutral surfaces（纯黑 / 纯白基底 + 中性容器阶梯）
  surface: string
  surfaceContainerLowest: string
  surfaceContainerLow: string
  surfaceContainer: string
  surfaceContainerHigh: string
  surfaceContainerHighest: string
  onSurface: string
  onSurfaceVariant: string
  outline: string
  outlineVariant: string
  inverseSurface: string
  inverseOnSurface: string
  scrim: string
  // error
  error: string
  onError: string
  errorContainer: string
  onErrorContainer: string
  // state layers
  stateHover: string
  statePress: string
  // elevation
  elev1: string
  elev2: string
  elev3: string
}

/** 由强调色种子生成完整 M3 角色表（深浅两套） */
export function schemeFromAccent(accent: string, dark: boolean): M3Scheme {
  const rgb = hexToRgb(accent) ?? { r: 124, g: 92, b: 255 }
  const lch = labToLch(rgbToLab(rgb.r, rgb.g, rgb.b))
  const h = lch.h
  const C = Math.max(36, Math.min(lch.C, 60))
  const C2 = C / 3
  const C3 = C / 2
  const th = (h + 60) % 360

  const onPrimary = onColorFor(accent)

  if (dark) {
    return {
      dark: true,
      primary: accent,
      onPrimary,
      primaryContainer: tone(30, C, h),
      onPrimaryContainer: tone(90, C * 0.4, h),
      inversePrimary: tone(40, C, h),
      secondary: tone(80, C2, h),
      onSecondary: tone(20, C2, h),
      secondaryContainer: tone(30, C2, h),
      onSecondaryContainer: tone(90, C2 * 0.5, h),
      tertiary: tone(80, C3, th),
      onTertiary: tone(20, C3, th),
      tertiaryContainer: tone(30, C3, th),
      onTertiaryContainer: tone(90, C3 * 0.5, th),
      surface: '#000000',
      surfaceContainerLowest: '#050505',
      surfaceContainerLow: '#0b0b0b',
      surfaceContainer: '#121212',
      surfaceContainerHigh: '#1a1a1a',
      surfaceContainerHighest: '#242424',
      onSurface: '#f2f2f2',
      onSurfaceVariant: '#9a9a9a',
      outline: '#8a8a8a',
      outlineVariant: 'rgba(255, 255, 255, 0.14)',
      inverseSurface: '#e8e8e8',
      inverseOnSurface: '#141414',
      scrim: 'rgba(0, 0, 0, 0.50)',
      error: '#ffb4ab',
      onError: '#5c1109',
      errorContainer: '#8c1d18',
      onErrorContainer: '#f9dedc',
      stateHover: 'rgba(255, 255, 255, 0.08)',
      statePress: 'rgba(255, 255, 255, 0.14)',
      elev1: '0 1px 3px rgba(0, 0, 0, 0.45)',
      elev2: '0 4px 14px rgba(0, 0, 0, 0.50)',
      elev3: '0 14px 36px rgba(0, 0, 0, 0.55)'
    }
  }

  return {
    dark: false,
    primary: accent,
    onPrimary,
    primaryContainer: tone(90, C, h),
    onPrimaryContainer: tone(10, C, h),
    inversePrimary: tone(80, C, h),
    secondary: tone(40, C2, h),
    onSecondary: onColorFor(tone(40, C2, h)),
    secondaryContainer: tone(90, C2, h),
    onSecondaryContainer: tone(10, C2, h),
    tertiary: tone(40, C3, th),
    onTertiary: onColorFor(tone(40, C3, th)),
    tertiaryContainer: tone(90, C3, th),
    onTertiaryContainer: tone(10, C3, th),
    surface: '#ffffff',
    surfaceContainerLowest: '#ffffff',
    surfaceContainerLow: '#f7f7f7',
    surfaceContainer: '#f1f1f1',
    surfaceContainerHigh: '#eaeaea',
    surfaceContainerHighest: '#e2e2e2',
    onSurface: '#141414',
    onSurfaceVariant: '#6f6f6f',
    outline: '#7a7a7a',
    outlineVariant: 'rgba(0, 0, 0, 0.14)',
    inverseSurface: '#1d1d1d',
    inverseOnSurface: '#f0f0f0',
    scrim: 'rgba(0, 0, 0, 0.35)',
    error: '#b3261e',
    onError: '#ffffff',
    errorContainer: '#f9dedc',
    onErrorContainer: '#410e0b',
    stateHover: 'rgba(0, 0, 0, 0.06)',
    statePress: 'rgba(0, 0, 0, 0.12)',
    elev1: '0 1px 3px rgba(0, 0, 0, 0.10)',
    elev2: '0 4px 14px rgba(0, 0, 0, 0.12)',
    elev3: '0 14px 36px rgba(0, 0, 0, 0.16)'
  }
}

// ── 形状阶梯（M3 shape scale） ─────────────────────────────────────
export const M3_SHAPE = {
  xs: '4px',
  sm: '8px',
  md: '12px',
  lg: '16px',
  xl: '28px',
  full: '999px'
} as const

// ── 字阶（M3E typescale：display / headline / title / body / label） ──
export const M3_TYPE = {
  display: { fontSize: '57px', lineHeight: '64px', fontWeight: 400 },
  headlineLg: { fontSize: '32px', lineHeight: '40px', fontWeight: 400 },
  headlineMd: { fontSize: '28px', lineHeight: '36px', fontWeight: 400 },
  headlineSm: { fontSize: '24px', lineHeight: '32px', fontWeight: 400 },
  titleLg: { fontSize: '22px', lineHeight: '28px', fontWeight: 400 },
  titleMd: { fontSize: '16px', lineHeight: '24px', fontWeight: 500 },
  titleSm: { fontSize: '14px', lineHeight: '20px', fontWeight: 500 },
  bodyLg: { fontSize: '16px', lineHeight: '24px', fontWeight: 400 },
  bodyMd: { fontSize: '14px', lineHeight: '20px', fontWeight: 400 },
  bodySm: { fontSize: '12px', lineHeight: '16px', fontWeight: 400 },
  labelLg: { fontSize: '14px', lineHeight: '20px', fontWeight: 500 },
  labelMd: { fontSize: '12px', lineHeight: '16px', fontWeight: 500 },
  labelSm: { fontSize: '11px', lineHeight: '16px', fontWeight: 500 }
} as const

// ── 动效（emphasized 曲线 + 弹簧；与 theme/motion.ts 对齐） ────────
export const M3_MOTION = {
  /** M3 emphasized decelerate：入场 / 展开 */
  emphasized: 'cubic-bezier(0.05, 0.7, 0.1, 1)',
  /** M3 emphasized accelerate：退场 / 收起 */
  emphasizedAccel: 'cubic-bezier(0.3, 0, 0.8, 0.15)',
  /** M3 standard */
  standard: 'cubic-bezier(0.2, 0, 0, 1)',
  durShort: '200ms',
  durMedium: '350ms',
  durLong: '500ms'
} as const

// ── 按钮 / 芯片 / 导航尺寸（m3e-canvas lib/tokens.ts 同名常量） ────
export const M3_BUTTON_SIZES = {
  xs: { h: 32, padX: 12, gap: 8, icon: 18, font: 14 },
  s: { h: 40, padX: 16, gap: 8, icon: 20, font: 14 },
  m: { h: 56, padX: 24, gap: 8, icon: 24, font: 16 },
  l: { h: 96, padX: 48, gap: 12, icon: 32, font: 24 }
} as const

export type M3ButtonSize = keyof typeof M3_BUTTON_SIZES

export const M3_CHIP = { h: 32, padX: 12, lead: 8, gap: 8, icon: 18, font: 14 } as const
export const M3_RAIL = { width: 96, top: 44, itemH: 52, gap: 12, indicatorW: 56, indicatorH: 32 } as const
export const M3_BAR = { height: 56 } as const
export const M3_FAB = { size: 56, radius: 16 } as const

/** 容器色 = 强调色 × 容器基底调和（旧版兼容语义：仅给仍引用 --pbox-accent-soft 的旧样式用） */
export function accentSoft(accent: string, dark: boolean): string {
  return mixColor(accent, dark ? '#000000' : '#ffffff', dark ? 0.62 : 0.8)
}
