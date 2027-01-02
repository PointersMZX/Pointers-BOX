// M3E FAB（v2.8.0）：56px 主操作浮动按钮（primaryContainer 底 + 16 圆角 + 海拔 3）；
// extended 形态 = 图标 + 文字；sm = 40px 紧凑版。
import { motion } from 'framer-motion'
import type { CSSProperties, ReactNode } from 'react'
import { SPRING } from '../../theme/motion'

export interface M3FabProps {
  icon: ReactNode
  label?: string
  onClick?: () => void
  ariaLabel: string
  size?: 'sm' | 'md'
  /** filled：primary 底（强调主操作） */
  variant?: 'primary' | 'filled'
  className?: string
  style?: CSSProperties
}

export default function M3Fab({
  icon,
  label,
  onClick,
  ariaLabel,
  size = 'md',
  variant = 'primary',
  className,
  style
}: M3FabProps) {
  return (
    <motion.button
      type="button"
      aria-label={ariaLabel}
      title={ariaLabel}
      whileTap={{ scale: 0.95 }}
      transition={{ ...SPRING.press }}
      onClick={onClick}
      className={`m3-fab${size === 'sm' ? ' m3-fab-sm' : ''}${variant === 'filled' ? ' m3-fab-filled' : ''}${className ? ` ${className}` : ''}`}
      style={{ padding: label ? undefined : 0, ...style }}
    >
      {icon}
      {label && <span>{label}</span>}
    </motion.button>
  )
}
