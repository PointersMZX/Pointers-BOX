// M3E 顶栏（v2.8.0）：页面标题（title-large 22px）+ 副标题 + 右侧操作区；可选返回按钮。
import type { ReactNode } from 'react'
import M3IconButton from './M3IconButton'
import { FiArrowLeft } from 'react-icons/fi'

export interface M3TopBarProps {
  title: ReactNode
  subtitle?: ReactNode
  /** 返回按钮（设置子页等） */
  onBack?: () => void
  backLabel?: string
  actions?: ReactNode
  /** 标题左侧图标 */
  icon?: ReactNode
  /** 底部间距（默认 16px） */
  mb?: number
}

export default function M3TopBar({
  title,
  subtitle,
  onBack,
  backLabel = '返回',
  actions,
  icon,
  mb = 16
}: M3TopBarProps) {
  return (
    <div className="m3-topbar" style={{ marginBottom: `${mb}px`, paddingLeft: onBack ? '12px' : undefined }}>
      {onBack && (
        <M3IconButton icon={<FiArrowLeft size={20} />} ariaLabel={backLabel} onClick={onBack} size="m" />
      )}
      {icon}
      <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: '1 1 auto' }}>
        <div className="m3-topbar-title">{title}</div>
        {subtitle && <div className="m3-topbar-sub">{subtitle}</div>}
      </div>
      {actions && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginLeft: 'auto' }}>
          {actions}
        </div>
      )}
    </div>
  )
}
