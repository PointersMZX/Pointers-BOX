// M3E 分段按钮（v2.8.0）：M3 segmented button（outline 外框 + 分段分隔线 +
// secondaryContainer 选中指示件滑动）。用于布局切换等单选场景。
import { motion } from 'framer-motion'
import type { ReactNode } from 'react'

export interface M3SegmentedOption<K extends string> {
  key: K
  label: string
  icon?: ReactNode
  title?: string
}

export interface M3SegmentedProps<K extends string> {
  options: readonly M3SegmentedOption<K>[]
  value: K
  onChange: (key: K) => void
  ariaLabel?: string
  /** 指示件 layoutId（同页多组分段按钮需唯一） */
  layoutId?: string
  className?: string
}

export default function M3Segmented<K extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  layoutId = 'm3-segmented-ind',
  className
}: M3SegmentedProps<K>) {
  return (
    <div className={`m3-segmented${className ? ` ${className}` : ''}`} role="radiogroup" aria-label={ariaLabel}>
      {options.map((o) => {
        const selected = o.key === value
        return (
          <button
            key={o.key}
            type="button"
            role="radio"
            aria-checked={selected}
            title={o.title}
            className={`m3-segmented-item${selected ? ' m3-segmented-item-selected' : ''}`}
            onClick={() => onChange(o.key)}
          >
            {selected && (
              <motion.span
                layoutId={layoutId}
                className="m3-segmented-ind"
                style={{ position: 'absolute', inset: 0 }}
                transition={{ type: 'spring', stiffness: 520, damping: 38 }}
              />
            )}
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              {o.icon}
              {o.label}
            </span>
          </button>
        )
      })}
    </div>
  )
}
