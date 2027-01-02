// M3E 搜索栏（v2.8.0）：56px 高、full 圆角、surfaceContainerHigh 底。
import type { CSSProperties, ReactNode } from 'react'
import { FiSearch } from 'react-icons/fi'

export interface M3SearchBarProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  onSubmit?: () => void
  leading?: ReactNode
  trailing?: ReactNode
  autoFocus?: boolean
  ariaLabel?: string
  className?: string
  style?: CSSProperties
}

export default function M3SearchBar({
  value,
  onChange,
  placeholder,
  onSubmit,
  leading,
  trailing,
  autoFocus = false,
  ariaLabel,
  className,
  style
}: M3SearchBarProps) {
  return (
    <form
      className={`m3-searchbar${className ? ` ${className}` : ''}`}
      style={style}
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit?.()
      }}
    >
      <span aria-hidden style={{ display: 'inline-flex', color: 'var(--on-surface-variant)', flexShrink: 0 }}>
        {leading ?? <FiSearch size={20} />}
      </span>
      <input
        type="search"
        aria-label={ariaLabel ?? placeholder}
        value={value}
        placeholder={placeholder}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
      />
      {trailing}
    </form>
  )
}
