import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { SPRING } from '../theme/motion'
import { useMagnetic } from '../utils/useMagnetic'

interface Props {
  children: ReactNode
  onClick?: () => void
  /** primary = 强调色实心；ghost = M3 高容器面描边 */
  variant?: 'primary' | 'ghost'
  size?: 'sm' | 'md'
  isDisabled?: boolean
  ariaLabel?: string
  title?: string
  /** 关闭克制磁吸（个别密集场景） */
  noMagnet?: boolean
}

/**
 * 主按钮（v2.7.0 M3E）：
 * 按压弹簧内缩回弹；primary = primary 面 + 海拔投影，ghost = surfaceHigh 面 + 发丝描边。
 * v2.5.0 克制磁吸保留（≤5px，触屏/减少动效自动关闭）。
 * 液态玻璃流光层与 backdrop 磨砂已随材质链退役。
 */
export default function GlassButton({
  children,
  onClick,
  variant = 'primary',
  size = 'md',
  isDisabled = false,
  ariaLabel,
  title,
  noMagnet = false
}: Props) {
  const pad = size === 'sm' ? '0.4rem 0.95rem' : '0.55rem 1.25rem'
  const fontSize = size === 'sm' ? '0.8rem' : '0.88rem'
  const bg =
    variant === 'primary'
      ? 'var(--primary)'
      : 'var(--surface-high)'
  const color = variant === 'primary' ? 'var(--on-primary)' : 'var(--on-surface)'
  const border =
    variant === 'primary'
      ? '1px solid transparent'
      : '1px solid var(--outline-variant)'
  // v2.5.0：克制磁吸（禁用态不吸）
  const magnet = useMagnetic<HTMLButtonElement>(isDisabled ? 0 : 4, 96)
  const magnetStyle = noMagnet || isDisabled ? {} : magnet.style

  return (
    <motion.button
      type="button"
      aria-label={ariaLabel}
      title={title}
      disabled={isDisabled}
      whileTap={isDisabled ? undefined : { scale: 0.94 }}
      transition={{ ...SPRING.press }}
      ref={noMagnet || isDisabled ? undefined : (magnet.ref as unknown as React.Ref<HTMLButtonElement>)}
      onClick={() => {
        if (isDisabled) return
        onClick?.()
      }}
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '0.4rem',
        padding: pad,
        fontSize,
        fontWeight: 600,
        lineHeight: 1.3,
        borderRadius: '9999px',
        cursor: isDisabled ? 'not-allowed' : 'pointer',
        background: bg,
        color,
        border,
        opacity: isDisabled ? 0.5 : 1,
        // M3E：primary 用海拔投影抬升，ghost 用发丝边（无磨砂/无内缘高光）
        boxShadow: variant === 'primary' ? 'var(--elev-1)' : 'none',
        transition: 'box-shadow var(--dur-short) var(--ease-emphasized), background-color var(--dur-short) var(--ease-emphasized)',
        ...magnetStyle
      }}
    >
      <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
        {children}
      </span>
    </motion.button>
  )
}
