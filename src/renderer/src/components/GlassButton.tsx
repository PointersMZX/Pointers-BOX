// 主按钮兼容层（v2.8.0）：委托给 M3E 组件层 M3Button。
// 新页面直接使用 components/m3/M3Button；旧调用点（variant primary/ghost、size sm/md）保持可用。
import type { ReactNode } from 'react'
import M3Button from './m3/M3Button'

interface Props {
  children: ReactNode
  onClick?: () => void
  /** primary = filled 主按钮；ghost = outlined 次按钮 */
  variant?: 'primary' | 'ghost'
  size?: 'sm' | 'md'
  isDisabled?: boolean
  ariaLabel?: string
  title?: string
  /** 保留参数（M3E 无磁吸，忽略） */
  noMagnet?: boolean
}

export default function GlassButton({
  children,
  onClick,
  variant = 'primary',
  size = 'md',
  isDisabled = false,
  ariaLabel,
  title
}: Props) {
  return (
    <M3Button
      variant={variant === 'primary' ? 'filled' : 'outlined'}
      size={size === 'sm' ? 'xs' : 's'}
      disabled={isDisabled}
      ariaLabel={ariaLabel}
      title={title}
      onClick={onClick}
    >
      {children}
    </M3Button>
  )
}
