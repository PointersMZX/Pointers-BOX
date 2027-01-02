// M3E 空状态（v2.8.0）：64px primaryContainer 圆形图标 + 标题 + 说明 + 可选操作。
import type { ReactNode } from 'react'

interface Props {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
}

export default function EmptyState({ icon, title, description, action }: Props) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '14px',
        padding: '80px 16px',
        textAlign: 'center'
      }}
    >
      {icon && (
        <span
          aria-hidden
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '64px',
            height: '64px',
            borderRadius: '999px',
            background: 'var(--primary-container)',
            color: 'var(--on-primary-container)',
            fontSize: '24px'
          }}
        >
          {icon}
        </span>
      )}
      <span style={{ fontSize: '18px', lineHeight: '24px', fontWeight: 600, color: 'var(--on-surface)' }}>{title}</span>
      {description && (
        <span style={{ fontSize: '13px', lineHeight: '20px', color: 'var(--on-surface-variant)', maxWidth: '420px' }}>
          {description}
        </span>
      )}
      {action}
    </div>
  )
}
