// M3E 文本框（v2.8.0）：M3 filled text field（surfaceContainerHighest + 底部描边 + 聚焦主色）。
import type { CSSProperties, ReactNode } from 'react'

export interface M3TextFieldProps {
  value: string
  onChange: (value: string) => void
  label?: string
  placeholder?: string
  type?: 'text' | 'password' | 'number' | 'search'
  maxLength?: number
  disabled?: boolean
  readOnly?: boolean
  autoFocus?: boolean
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void
  leading?: ReactNode
  trailing?: ReactNode
  size?: 'sm' | 'md'
  error?: boolean
  ariaLabel?: string
  className?: string
  style?: CSSProperties
}

export default function M3TextField({
  value,
  onChange,
  label,
  placeholder,
  type = 'text',
  maxLength,
  disabled = false,
  readOnly = false,
  autoFocus = false,
  onKeyDown,
  leading,
  trailing,
  size = 'md',
  error = false,
  ariaLabel,
  className,
  style
}: M3TextFieldProps) {
  return (
    <label className={className} style={{ display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0, ...style }}>
      {label && (
        <span style={{ fontSize: '12px', lineHeight: '16px', fontWeight: 500, color: 'var(--on-surface-variant)' }}>
          {label}
        </span>
      )}
      <span style={{ position: 'relative', display: 'flex', alignItems: 'center', minWidth: 0 }}>
        {leading && (
          <span
            aria-hidden
            style={{
              position: 'absolute',
              left: '14px',
              display: 'inline-flex',
              color: 'var(--on-surface-variant)',
              pointerEvents: 'none'
            }}
          >
            {leading}
          </span>
        )}
        <input
          type={type}
          aria-label={ariaLabel ?? label}
          className={`m3-textfield${size === 'sm' ? ' m3-textfield-sm' : ''}${error ? ' m3-textfield-error' : ''}`}
          value={value}
          placeholder={placeholder}
          maxLength={maxLength}
          disabled={disabled}
          readOnly={readOnly}
          autoFocus={autoFocus}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          style={{
            paddingLeft: leading ? '42px' : undefined,
            paddingRight: trailing ? '42px' : undefined
          }}
        />
        {trailing && (
          <span style={{ position: 'absolute', right: '10px', display: 'inline-flex', alignItems: 'center' }}>
            {trailing}
          </span>
        )}
      </span>
    </label>
  )
}
