// M3E 按钮（v2.8.0）：filled / tonal / outlined / elevated / text（+ danger 语义色）
// 尺寸沿用 m3e-canvas 的 xs/s/m/l（32/40/48/56）；按压弹簧内缩回弹；状态层走 CSS ::after。
import { motion } from 'framer-motion'
import type { CSSProperties, ReactNode } from 'react'
import { SPRING } from '../../theme/motion'

export type M3ButtonVariant = 'filled' | 'tonal' | 'outlined' | 'elevated' | 'text' | 'danger' | 'danger-tonal'
export type M3ButtonSize = 'xs' | 's' | 'm' | 'l'

export interface M3ButtonProps {
  children?: ReactNode
  onClick?: (e?: React.MouseEvent<HTMLButtonElement>) => void
  variant?: M3ButtonVariant
  size?: M3ButtonSize
  disabled?: boolean
  ariaLabel?: string
  title?: string
  type?: 'button' | 'submit'
  leading?: ReactNode
  trailing?: ReactNode
  fullWidth?: boolean
  className?: string
  style?: CSSProperties
  dataNoPtr?: boolean
}

export default function M3Button({
  children,
  onClick,
  variant = 'filled',
  size = 's',
  disabled = false,
  ariaLabel,
  title,
  type = 'button',
  leading,
  trailing,
  fullWidth = false,
  className,
  style,
  dataNoPtr
}: M3ButtonProps) {
  return (
    <motion.button
      type={type}
      aria-label={ariaLabel}
      title={title}
      disabled={disabled}
      data-no-ptr={dataNoPtr ? true : undefined}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      transition={{ ...SPRING.press }}
      onClick={(e) => {
        if (disabled) return
        onClick?.(e)
      }}
      className={`m3-btn m3-btn-${size} m3-btn-${variant}${className ? ` ${className}` : ''}`}
      style={{ width: fullWidth ? '100%' : undefined, ...style }}
    >
      {leading}
      {children}
      {trailing}
    </motion.button>
  )
}
