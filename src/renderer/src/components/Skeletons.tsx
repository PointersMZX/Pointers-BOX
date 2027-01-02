import { Skeleton, SkeletonText } from '@chakra-ui/react'
import M3Card from './m3/M3Card'

// v2.8.0 M3E 骨架屏：加载态占位（M3 卡片形制 + 脉冲动画由 Chakra Skeleton 提供）

/** 卡片网格骨架（首页推荐 / 资源库网格通用） */
export function CardGridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '16px' }}>
      {Array.from({ length: count }, (_, i) => (
        <M3Card key={i} padding="16px" minH="170px" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Skeleton height="16px" width="60%" />
          <SkeletonText noOfLines={3} spacing={2} skeletonHeight="10px" />
          <Skeleton height="12px" width="40%" marginTop="auto" />
        </M3Card>
      ))}
    </div>
  )
}

/** 行骨架（链接列表通用） */
export function RowSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {Array.from({ length: count }, (_, i) => (
        <M3Card key={i} padding="16px">
          <Skeleton height="14px" width="45%" marginBottom="8px" />
          <Skeleton height="10px" width="80%" />
        </M3Card>
      ))}
    </div>
  )
}
