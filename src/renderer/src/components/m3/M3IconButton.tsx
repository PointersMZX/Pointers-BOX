// M3E 图标按钮（v2.8.0）：standard / filled / tonal / outlined；圆形触达面。
import { motion } from 'framer-motion'
import type { CSSProperties, ReactNode } from 'react'
import { SPRING } from '../../theme/motion'

export type M3IconButtonVariant = 'standard' | 'filled' | 'tonal' | 'outlined'
export type M3IconButtonSize = 'xs' | 's' | 'm' | 'l'

export interface M3IconButtonProps {
  icon: ReactNode
  ariaLabel: string
  onClick?: (e?: React.MouseEvent<HTMLButtonElement>) => void
  variant?: M3IconButtonVariant
  size?: M3IconButtonSize
  disabled?: boolean
  title?: string
  /** 选中/激活态：附加 secondaryContainer 底（用于工具栏切换按钮） */
  selected?: boolean
  className?: string
  style?: CSSProperties
  dataNoPtr?: boolean
}

export default function M3IconButton({
  icon,
  ariaLabel,
  onClick,
  variant = 'standard',
  size = 'm',
  disabled = false,
  title,
  selected = false,
  className,
  style,
  dataNoPtr
}: M3IconButtonProps) {
  return (
    <motion.button
      type="button"
      aria-label={ariaLabel}
      title={title ?? ariaLabel}
      disabled={disabled}
      aria-pressed={selected || undefined}
      data-no-ptr={dataNoPtr ? true : undefined}
      whileTap={disabled ? undefined : { scale: 0.92 }}
      transition={{ ...SPRING.press }}
      onClick={(e) => {
        if (disabled) return
        onClick?.(e)
      }}
      className={`m3-iconbtn m3-iconbtn-${size} m3-iconbtn-${variant}${className ? ` ${className}` : ''}`}
      style={{
        ...(selected
          ? { background: 'var(--secondary-container)', color: 'var(--on-secondary-container)', boxShadow: 'none' }
          : {}),
        ...style
      }}
    >
      {icon}
    </motion.button>
  )
}
