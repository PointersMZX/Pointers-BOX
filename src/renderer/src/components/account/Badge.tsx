// 权限徽章（v2.7.0，规范 §4.2/§4.5 附录 B）：
// 单权限色标 + 组合徽章（Root/SVIP/MAX）。颜色表在 shared/account BADGE_STYLE。
import { Badge as ChakraBadge } from '@chakra-ui/react'
import { BADGE_STYLE } from '../../../../shared/account'

export function Badge({ label }: { label: string }) {
  const s = BADGE_STYLE[label] ?? BADGE_STYLE.Alpha!
  return (
    <ChakraBadge
      fontSize="10px"
      fontWeight={700}
      px={2}
      py={0.5}
      borderRadius="full"
      // Chakra Badge 默认 text-transform: uppercase（会显示成 ALPHA/BETA），权限名按规范原样展示
      textTransform="none"
      style={{
        background: s.bg,
        color: s.fg,
        boxShadow: `inset 0 0 0 1px ${s.border}`
      }}
    >
      {label}
    </ChakraBadge>
  )
}

/** 徽章行（flex-wrap，可换行；dev 激活时 Root + 其余并排不合并） */
export function BadgeRow({ labels }: { labels: string[] }) {
  if (!labels.length) return null
  return (
    <span style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center' }}>
      {labels.map((b) => (
        <Badge key={b} label={b} />
      ))}
    </span>
  )
}
