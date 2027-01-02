// M3E 对话框（v2.8.0）：scrim 遮罩 + surfaceContainerHigh 面板（28 圆角、海拔 3）。
// 入场 = emphasized decelerate 缩放淡入；Esc / 点遮罩关闭（closeOnOverlay=false 时禁点遮罩）。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { SPRING } from '../../theme/motion'

export interface M3DialogProps {
  open: boolean
  onClose: () => void
  children: ReactNode
  /** 标题（headline-small 22px） */
  title?: ReactNode
  /** 标题区图标 */
  icon?: ReactNode
  /** 标题区右侧附加内容（徽章/日期等） */
  headerExtra?: ReactNode
  /** 底部操作区（M3 文本按钮靠右排列；调用方自行放按钮） */
  actions?: ReactNode
  maxW?: string
  maxH?: string
  /** false：点遮罩不关闭（强制弹窗） */
  closeOnOverlay?: boolean
  zIndex?: number
  ariaLabel?: string
  bodyPadding?: string
  style?: CSSProperties
}

export default function M3Dialog({
  open,
  onClose,
  children,
  title,
  icon,
  headerExtra,
  actions,
  maxW = '520px',
  maxH = '86vh',
  closeOnOverlay = true,
  zIndex = 1400,
  ariaLabel,
  bodyPadding = '8px 24px 20px',
  style
}: M3DialogProps) {
  const [portalEl] = useState(() => (typeof document !== 'undefined' ? document.body : null))

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!portalEl) return null

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="m3-dialog-overlay"
          className="pbox-modal-overlay"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.2, ease: 'easeIn' } }}
          onClick={closeOnOverlay ? onClose : undefined}
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
        >
          <motion.div
            className="pbox-modal-panel"
            style={{
              width: '100%',
              maxWidth: maxW,
              maxHeight: maxH,
              display: 'flex',
              flexDirection: 'column',
              ...style
            }}
            initial={{ scale: 0.92, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0, transition: { ...SPRING.settle } }}
            exit={{ scale: 0.96, opacity: 0, transition: { duration: 0.16, ease: 'easeIn' } }}
            onClick={(e) => e.stopPropagation()}
          >
            {(title || headerExtra) && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '24px 24px 12px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  {icon}
                  {title && (
                    <span style={{ fontSize: '22px', lineHeight: '28px', fontWeight: 500, color: 'var(--on-surface)' }}>
                      {title}
                    </span>
                  )}
                </div>
                {headerExtra}
              </div>
            )}
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: bodyPadding }}>{children}</div>
            {actions && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '12px 24px 24px',
                  flexWrap: 'wrap'
                }}
              >
                {actions}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    portalEl
  )
}
