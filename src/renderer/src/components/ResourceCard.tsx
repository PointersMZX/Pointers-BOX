// 资源卡片（v2.8.0 M3E 重写）：
// elevated 卡片（surfaceContainerLow + 16 圆角 + 海拔 1）；标题（title-md）+
// 分享项数芯片 + 收藏星标；简介（body-md 次要色）；底部发布日期 + tonal「详情」按钮。
// data-no-ptr：卡片区域不作为下拉刷新手势起点（只在列表空白处下拉刷新）。
import { useState } from 'react'
import { FiEye, FiStar } from 'react-icons/fi'
import type { Resource } from '../../../shared/types'
import { getResourceShares } from '../../../shared/validate'
import { useFavoritesStore } from '../store/favoritesStore'
import ResourceDetailModal from './ResourceDetailModal'
import M3Card from './m3/M3Card'
import M3Button from './m3/M3Button'
import M3IconButton from './m3/M3IconButton'

interface Props {
  resource: Resource
  /** 提供时由父级打开详情弹窗；未提供时卡片内部自持弹窗 */
  onOpen?: (resource: Resource) => void
  /** 卡片最小高度（堆叠布局下卡片规格统一，由父级传入；默认 170px 通用） */
  minH?: string
}

export default function ResourceCard({ resource, onOpen, minH = '170px' }: Props) {
  const [localOpen, setLocalOpen] = useState(false)
  const fav = useFavoritesStore((st) => st.ids.has(String(resource.id)))
  const toggleFav = useFavoritesStore((st) => st.toggle)

  const openDetail = (): void => {
    if (onOpen) onOpen(resource)
    else setLocalOpen(true)
  }

  return (
    <>
      <M3Card
        dataNoPtr
        onClick={openDetail}
        ariaLabel={`查看资源详情：${resource.name}`}
        padding="16px"
        minH={minH}
        style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}
      >
        {/* 标题行：名称 + 分享项数芯片 + 收藏星标 */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
          <span
            title={resource.name}
            style={{
              fontSize: '16px',
              lineHeight: '24px',
              fontWeight: 600,
              color: 'var(--on-surface)',
              whiteSpace: 'normal',
              wordBreak: 'break-word',
              flex: 1,
              minWidth: 0
            }}
          >
            {resource.name}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}>
            <span
              style={{
                padding: '0 8px',
                height: '24px',
                lineHeight: '24px',
                borderRadius: '999px',
                background: 'var(--secondary-container)',
                color: 'var(--on-secondary-container)',
                fontSize: '11px',
                fontWeight: 600,
                whiteSpace: 'nowrap'
              }}
            >
              {getResourceShares(resource).length} 项
            </span>
            <M3IconButton
              size="xs"
              variant="standard"
              ariaLabel={fav ? '取消收藏' : '收藏'}
              title={fav ? '取消收藏' : '收藏'}
              onClick={(e) => {
                e?.stopPropagation()
                void toggleFav(resource.id)
              }}
              icon={
                <FiStar
                  size={16}
                  fill={fav ? 'var(--primary)' : 'none'}
                  color={fav ? 'var(--primary)' : 'var(--on-surface-variant)'}
                />
              }
            />
          </span>
        </div>

        {/* 简介 */}
        <span
          style={{
            fontSize: '13px',
            lineHeight: '20px',
            color: 'var(--on-surface-variant)',
            flex: 1,
            whiteSpace: 'normal',
            wordBreak: 'break-word'
          }}
        >
          {resource.introduction || '暂无简介'}
        </span>

        {/* 底部：发布日期 + 详情按钮 */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <span style={{ fontSize: '11px', lineHeight: '16px', color: 'var(--on-surface-variant)' }}>
            {resource.release_date ?? ''}
          </span>
          <M3Button
            size="xs"
            variant="tonal"
            ariaLabel={`查看详情：${resource.name}`}
            onClick={(e) => {
              e?.stopPropagation()
              openDetail()
            }}
            leading={<FiEye size={14} />}
          >
            详情
          </M3Button>
        </div>
      </M3Card>

      {/* 未提供 onOpen 时卡片自持详情弹窗 */}
      {!onOpen && (
        <ResourceDetailModal resource={resource} isOpen={localOpen} onClose={() => setLocalOpen(false)} />
      )}
    </>
  )
}
