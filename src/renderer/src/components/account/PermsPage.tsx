// 设置 → 权限子页（v2.8.0 M3E，规范 §8.7）：
// 当前状态徽章预览 + 各权限行（同激活面板）+ dev 可手动关闭。
// VIP 行：未激活时「对照名单」，命中后「已在 VIP 名单」。
import { useToast } from '@chakra-ui/react'
import { useAccountStore } from '../../store/accountStore'
import PermsPanel from './PermsPanel'
import { BadgeRow } from './Badge'
import M3Button from '../m3/M3Button'
import M3Card from '../m3/M3Card'
import M3TopBar from '../m3/M3TopBar'

export default function PermsPage({ onBack }: { onBack: () => void }) {
  const current = useAccountStore((s) => s.current)
  const setDevMode = useAccountStore((s) => s.setDevMode)
  const badges = useAccountStore((s) => s.badges())
  const toast = useToast()

  const devLive = !!current?.perms.dev

  const closeDev = (): void => {
    setDevMode(false)
    toast({ title: '开发者模式已关闭', status: 'info', duration: 2000, position: 'top' })
  }

  if (!current) {
    return (
      <div style={{ padding: '0 0 24px', maxWidth: '820px' }}>
        <M3TopBar title="权限" onBack={onBack} backLabel="返回设置" />
        <p style={{ margin: 0, fontSize: '14px', color: 'var(--on-surface-variant)' }}>
          未登录，登录后可查看与激活权限。
        </p>
      </div>
    )
  }

  return (
    <div style={{ paddingBottom: '24px', maxWidth: '820px' }}>
      <M3TopBar title="权限" onBack={onBack} backLabel="返回设置" mb={16} />

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
        <span style={{ fontSize: '13px', color: 'var(--primary)', fontWeight: 600 }}>当前状态</span>
        <BadgeRow labels={badges} />
        {badges.length === 0 && <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>暂无权限</span>}
      </div>

      <PermsPanel account={current} />

      {devLive && (
        <M3Card
          variant="filled"
          padding="14px 16px"
          style={{
            marginTop: '16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap'
          }}
        >
          <span style={{ fontSize: '13px', color: 'var(--on-surface-variant)' }}>
            开发者模式（Root）已激活，可手动关闭
          </span>
          <M3Button size="xs" variant="outlined" onClick={closeDev} style={{ color: 'var(--error)', boxShadow: 'inset 0 0 0 1px var(--outline-variant)' }}>
            关闭开发者模式
          </M3Button>
        </M3Card>
      )}
    </div>
  )
}
