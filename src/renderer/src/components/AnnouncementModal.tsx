// 平台公告启动弹窗（v2.8.0 M3E）：M3 对话框；启动拉到公告即弹一次，
// 遮罩/Esc/按钮均可关闭，主页公告卡保留常驻展示。
import { FiBell, FiX } from 'react-icons/fi'
import type { Announcement } from '../../../shared/types'
import M3Button from './m3/M3Button'
import M3Dialog from './m3/M3Dialog'
import M3IconButton from './m3/M3IconButton'

interface Props {
  announcement: Announcement | null
  /** 启动时自动弹；同一会话内关闭后不再弹（数据刷新不重弹） */
  open: boolean
  onClose: () => void
}

export default function AnnouncementModal({ announcement, open, onClose }: Props) {
  return (
    <M3Dialog
      open={open && !!announcement}
      onClose={onClose}
      ariaLabel="平台公告"
      title="平台公告"
      icon={<FiBell size={20} color="var(--primary)" />}
      headerExtra={
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {announcement?.date && (
            <span
              style={{
                padding: '0 10px',
                height: '24px',
                lineHeight: '24px',
                borderRadius: '999px',
                background: 'var(--secondary-container)',
                color: 'var(--on-secondary-container)',
                fontSize: '12px',
                fontWeight: 600
              }}
            >
              {announcement.date}
            </span>
          )}
          <M3IconButton ariaLabel="关闭公告" icon={<FiX size={18} />} size="m" onClick={onClose} />
        </div>
      }
      actions={
        <M3Button size="s" variant="filled" ariaLabel="知道了" onClick={onClose}>
          知道了
        </M3Button>
      }
    >
      <p
        style={{
          margin: 0,
          fontSize: '14px',
          lineHeight: 1.75,
          color: 'var(--on-surface)',
          whiteSpace: 'pre-wrap'
        }}
      >
        {announcement?.content}
      </p>
    </M3Dialog>
  )
}
