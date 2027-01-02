// M3E 开关（v2.8.0）：52×32 轨道 + 16/24 拇指；开启 = primary 轨 + onPrimary 拇指。
// role="switch" 语义，键盘可达（Space/Enter）。
import type { CSSProperties } from 'react'

export interface M3SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  ariaLabel?: string
  title?: string
  style?: CSSProperties
}

export default function M3Switch({
  checked,
  onChange,
  disabled = false,
  ariaLabel,
  title,
  style
}: M3SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      title={title ?? ariaLabel}
      disabled={disabled}
      onClick={() => {
        if (!disabled) onChange(!checked)
      }}
      style={{
        position: 'relative',
        flexShrink: 0,
        width: '52px',
        height: '32px',
        padding: 0,
        border: '2px solid',
        borderColor: checked ? 'var(--primary)' : 'var(--outline)',
        borderRadius: '999px',
        background: checked ? 'var(--primary)' : 'transparent',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.38 : 1,
        transition:
          'background-color var(--dur-short) var(--ease-emphasized), border-color var(--dur-short) var(--ease-emphasized)',
        ...style
      }}
    >
      <span
        aria-hidden
        style={{
          position: 'absolute',
          top: '50%',
          left: checked ? 'calc(100% - 24px)' : '4px',
          width: checked ? '24px' : '16px',
          height: checked ? '24px' : '16px',
          transform: 'translateY(-50%)',
          borderRadius: '999px',
          background: checked ? 'var(--on-primary)' : 'var(--outline)',
          transition:
            'left var(--dur-short) var(--ease-emphasized), width var(--dur-short) var(--ease-emphasized), height var(--dur-short) var(--ease-emphasized), background-color var(--dur-short) var(--ease-emphasized)'
        }}
      />
    </button>
  )
}
