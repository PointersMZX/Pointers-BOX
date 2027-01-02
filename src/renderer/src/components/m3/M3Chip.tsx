// M3E 筛选芯片（v2.8.0）：未选中 = outline 描边；选中 = secondaryContainer + 对勾。
import { FiCheck } from 'react-icons/fi'
import type { CSSProperties, ReactNode } from 'react'

export interface M3ChipProps {
  children?: ReactNode
  selected?: boolean
  onClick?: () => void
  icon?: ReactNode
  /** 末尾计数（分类条/筛选芯片） */
  count?: number
  title?: string
  ariaLabel?: string
  className?: string
  style?: CSSProperties
}

export default function M3Chip({
  children,
  selected = false,
  onClick,
  icon,
  count,
  title,
  ariaLabel,
  className,
  style
}: M3ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={ariaLabel}
      title={title}
      onClick={onClick}
      className={`m3-chip${selected ? ' m3-chip-selected' : ''}${className ? ` ${className}` : ''}`}
      style={style}
    >
      {selected ? <FiCheck size={14} aria-hidden /> : icon}
      <span>{children}</span>
      {typeof count === 'number' && (
        <span style={{ opacity: 0.7, fontSize: '12px', fontWeight: 500 }}>{count}</span>
      )}
    </button>
  )
}
