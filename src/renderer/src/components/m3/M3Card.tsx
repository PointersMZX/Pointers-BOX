// M3E 卡片（v2.8.0）：elevated / filled / outlined；shape sm(12) / md(16) / lg(28)。
import type { CSSProperties, ReactNode } from 'react'

export type M3CardVariant = 'elevated' | 'filled' | 'outlined'
export type M3CardShape = 'sm' | 'md' | 'lg'

export interface M3CardProps {
  children?: ReactNode
  variant?: M3CardVariant
  shape?: M3CardShape
  /** 可点击卡：hover 抬升 + 键盘可达（role=button） */
  onClick?: () => void
  ariaLabel?: string
  title?: string
  padding?: string | number
  minH?: string | number
  className?: string
  style?: CSSProperties
  dataNoPtr?: boolean
}

export default function M3Card({
  children,
  variant = 'elevated',
  shape = 'md',
  onClick,
  ariaLabel,
  title,
  padding,
  minH,
  className,
  style,
  dataNoPtr
}: M3CardProps) {
  const cls = `m3-card m3-card-${variant} m3-card-${shape}${onClick ? ' m3-card-interactive' : ''}${className ? ` ${className}` : ''}`
  const s: CSSProperties = {
    padding: padding ?? '20px',
    minHeight: minH,
    ...style
  }
  if (onClick) {
    return (
      <div
        role="button"
        tabIndex={0}
        aria-label={ariaLabel}
        title={title}
        data-no-ptr={dataNoPtr ? true : undefined}
        className={cls}
        style={s}
        onClick={onClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onClick()
          }
        }}
      >
        {children}
      </div>
    )
  }
  return (
    <div className={cls} style={s} data-no-ptr={dataNoPtr ? true : undefined}>
      {children}
    </div>
  )
}
