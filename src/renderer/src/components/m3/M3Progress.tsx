// M3E 线性进度条（v2.8.0）：secondaryContainer 轨道 + primary 指示段（4px 高、两端圆角）。
import type { CSSProperties } from 'react'

export interface M3ProgressProps {
  /** 0..100 */
  value: number
  height?: number
  color?: string
  track?: string
  ariaLabel?: string
  className?: string
  style?: CSSProperties
}

export default function M3Progress({
  value,
  height = 4,
  color = 'var(--primary)',
  track = 'var(--secondary-container)',
  ariaLabel,
  className,
  style
}: M3ProgressProps) {
  const pct = Math.max(0, Math.min(100, value))
  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={className}
      style={{
        width: '100%',
        height: `${height}px`,
        borderRadius: '999px',
        background: track,
        overflow: 'hidden',
        ...style
      }}
    >
      <div
        style={{
          width: `${pct}%`,
          height: '100%',
          borderRadius: '999px',
          background: color,
          transition: 'width .35s var(--ease-emphasized)'
        }}
      />
    </div>
  )
}
