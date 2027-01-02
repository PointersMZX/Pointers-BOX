// 资源详情弹窗（v2.8.0 M3E 重写）：M3 对话框（28 圆角 + surfaceContainerHigh + 海拔 3）。
// 内容：编号/分类芯片 + 名称 + 日期 + 简介 + 每一个分享项的名称与「领取」跳转入口 + 「分享此资源」。
// 分享项不明文展示链接（只有领取跳转入口）；平台绑定分享复制分享页链接，接收方回平台领取。
import { useToast } from '@chakra-ui/react'
import { FiExternalLink, FiShare2, FiX } from 'react-icons/fi'
import type { Resource } from '../../../shared/types'
import { getResourceShares } from '../../../shared/validate'
import { openClaim, shareResource } from '../platform'
import M3Button from './m3/M3Button'
import M3Dialog from './m3/M3Dialog'
import M3IconButton from './m3/M3IconButton'

interface Props {
  resource: Resource | null
  isOpen: boolean
  onClose: () => void
}

export default function ResourceDetailModal({ resource, isOpen, onClose }: Props) {
  const toast = useToast()
  const shares = resource ? getResourceShares(resource) : []

  return (
    <M3Dialog
      open={isOpen && !!resource}
      onClose={onClose}
      ariaLabel={resource ? `资源详情：${resource.name}` : '资源详情'}
      title={resource?.name}
      headerExtra={
        <M3IconButton ariaLabel="关闭详情" icon={<FiX size={18} />} size="m" onClick={onClose} />
      }
      maxW="560px"
      maxH="84vh"
      actions={
        <M3Button variant="text" size="s" onClick={onClose}>
          关闭
        </M3Button>
      }
    >
      {resource && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {/* 编号 / 分类 / 日期 */}
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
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
              #{String(resource.id)}
            </span>
            <span
              style={{
                padding: '0 10px',
                height: '24px',
                lineHeight: '24px',
                borderRadius: '999px',
                background: 'var(--primary-container)',
                color: 'var(--on-primary-container)',
                fontSize: '12px',
                fontWeight: 600
              }}
            >
              {resource.category}
            </span>
            <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)', display: 'inline-flex', gap: '10px', flexWrap: 'wrap' }}>
              {resource.release_date && <span>发布：{resource.release_date}</span>}
              {resource.last_modified && <span>更新：{resource.last_modified}</span>}
            </span>
          </div>

          {/* 简介 */}
          <p
            style={{
              margin: 0,
              fontSize: '14px',
              lineHeight: '1.85',
              color: 'var(--on-surface-variant)',
              whiteSpace: 'pre-wrap'
            }}
          >
            {resource.introduction || '暂无简介'}
          </p>

          <hr className="pbox-hairline" />

          <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--on-surface)' }}>
            分享项（{shares.length}）
          </div>

          {/* 分享项列表 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {shares.map((share, i) => (
              <div
                key={`${share.url}-${i}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '12px 14px',
                  borderRadius: 'var(--shape-md)',
                  background: 'var(--surface-container-highest)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
                  <span
                    style={{
                      flexShrink: 0,
                      width: '24px',
                      height: '24px',
                      borderRadius: '999px',
                      background: 'var(--surface-container)',
                      color: 'var(--on-surface-variant)',
                      fontSize: '11px',
                      fontWeight: 600,
                      display: 'grid',
                      placeItems: 'center'
                    }}
                  >
                    {i + 1}
                  </span>
                  <span
                    style={{
                      fontSize: '14px',
                      fontWeight: 600,
                      color: 'var(--on-surface)',
                      whiteSpace: 'normal',
                      wordBreak: 'break-word'
                    }}
                  >
                    {share.name}
                  </span>
                </div>
                <M3Button
                  size="xs"
                  variant="filled"
                  ariaLabel={`领取分享项：${share.name}`}
                  leading={<FiExternalLink size={14} />}
                  onClick={() => {
                    openClaim(share.url)
                    onClose()
                  }}
                >
                  领取
                </M3Button>
              </div>
            ))}
          </div>

          <hr className="pbox-hairline" />

          {/* 平台绑定分享 */}
          <div>
            <M3Button
              size="s"
              variant="tonal"
              ariaLabel="分享此资源"
              title="复制平台分享链接发给朋友，对方打开后在平台上领取"
              leading={<FiShare2 size={16} />}
              onClick={() => {
                void shareResource(resource)
                  .then((mode) => {
                    if (mode === 'copied') {
                      toast({
                        title: '已复制，发给朋友后对方在平台上领取',
                        status: 'success',
                        duration: 3000,
                        position: 'top'
                      })
                    }
                  })
                  .catch(() => {
                    toast({
                      title: '分享失败，请稍后再试',
                      status: 'error',
                      duration: 3000,
                      position: 'top'
                    })
                  })
              }}
            >
              分享此资源
            </M3Button>
          </div>
        </div>
      )}
    </M3Dialog>
  )
}
