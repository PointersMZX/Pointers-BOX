// 设置页用户卡（v2.8.0 M3E，规范 §8.6）：入口卡，点击进入资料内页。
// 内容三行纵向：①用户名 ②权限徽章行 ③状态(=签名；无签名→「点击编辑个人资料」)。
// 左侧字母头像。布局约束：三行纵向，避免 4 枚徽章挤掉长用户名。
import { badgeList, type Account } from '../../../../shared/account'
import Avatar from './Avatar'
import { BadgeRow } from './Badge'
import M3Card from '../m3/M3Card'

export default function UserCard({ account, onClick }: { account: Account; onClick: () => void }) {
  return (
    <M3Card
      onClick={onClick}
      ariaLabel="编辑个人资料"
      padding="16px 20px"
      style={{ marginBottom: '16px' }}
    >
      <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
        <Avatar account={account} size={48} />
        <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span
            style={{
              fontWeight: 700,
              color: 'var(--on-surface)',
              whiteSpace: 'normal',
              wordBreak: 'break-word'
            }}
          >
            {account.username || account.account}
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center' }}>
            <BadgeRow labels={accountBadges(account)} />
          </div>
          <span
            style={{
              fontSize: '12px',
              lineHeight: '16px',
              color: 'var(--on-surface-variant)',
              whiteSpace: 'normal',
              wordBreak: 'break-word'
            }}
          >
            {account.signature || '点击编辑个人资料'}
          </span>
        </div>
        <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)', flexShrink: 0 }}>编辑资料 ›</span>
      </div>
    </M3Card>
  )
}

function accountBadges(a: Account): string[] {
  return badgeList(a)
}
