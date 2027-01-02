// 激活权限面板（v2.8.0 M3E，规范 §8.4/§8.7）：
// 四权限从高到低列出（开发者模式 / Alpha / VIP / Beta）。
// 每行：权限名 + 激活控件（按钮/输入框）+ 状态 + 勾选标记（已激活打勾）。
// dev：两步弹窗；alpha/beta：密码输入 + 激活/重新激活；vip：对照名单或邮件申请。
import { useToast } from '@chakra-ui/react'
import { useState } from 'react'
import { FiCheck } from 'react-icons/fi'
import {
  PERM_LABEL,
  PERM_ORDER,
  PERM_WINDOW_DAYS,
  VIP_APPLY_EMAIL,
  type Account,
  type PermLevel
} from '../../../../shared/account'
import { useAccountStore } from '../../store/accountStore'
import DevActivationModal from '../DevActivationModal'
import M3Button from '../m3/M3Button'
import M3TextField from '../m3/M3TextField'

interface Props {
  account: Account | null
  /** 首启引导内：VIP 未命中时给 mailto 申请链接 + dev 弹窗强制 */
  showMailto?: boolean
  forced?: boolean
  /** 状态变化后通知父组件刷新（权限被授予/激活） */
  onChanged?: () => void
}

export default function PermsPanel({ account, showMailto = false, forced = false, onChanged }: Props) {
  const toast = useToast()
  const [devOpen, setDevOpen] = useState(false)
  const [codes, setCodes] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const activate = useAccountStore((s) => s.activate)
  const matchVip = useAccountStore((s) => s.matchVip)
  const permView = useAccountStore((s) => s.permView)

  if (!account) return null

  const doActivate = async (level: 'alpha' | 'beta'): Promise<void> => {
    if (busy) return
    setBusy(true)
    const r = await activate(level, (codes[level] ?? '').trim())
    setBusy(false)
    if (!r.ok) {
      toast({ title: r.err ?? '激活失败', status: 'error', duration: 3000, position: 'top' })
      return
    }
    toast({ title: `已激活（${PERM_WINDOW_DAYS} 天有效）`, status: 'success', duration: 2500, position: 'top' })
    setCodes((c) => ({ ...c, [level]: '' }))
    onChanged?.()
  }

  const doMatch = async (): Promise<void> => {
    if (busy) return
    setBusy(true)
    const r = await matchVip()
    setBusy(false)
    if (!r.ok) {
      toast({ title: `名单暂不可用：${r.reason ?? ''}`, status: 'error', duration: 3500, position: 'top' })
      return
    }
    if (account.perms.vip) {
      toast({ title: '已在 VIP 名单，权限已生效', status: 'success', duration: 2500, position: 'top' })
    } else {
      toast({ title: '未在当期名单，下轮轮换后再申请', status: 'info', duration: 3000, position: 'top' })
    }
    onChanged?.()
  }

  const renderRow = (level: PermLevel): React.ReactNode => {
    const info = permView(level)
    const label = PERM_LABEL[level]

    if (level === 'dev') {
      return (
        <Row key={level} label={label}>
          {account.perms.dev ? (
            <>
              <span style={{ fontSize: '13px', color: 'var(--on-surface-variant)', flex: 1 }}>已激活</span>
              <Check />
            </>
          ) : (
            <M3Button size="xs" variant="outlined" onClick={() => setDevOpen(true)}>
              激活
            </M3Button>
          )}
        </Row>
      )
    }

    if (level === 'alpha' || level === 'beta') {
      return (
        <Row key={level} label={label}>
          {info.live ? (
            <>
              <span style={{ fontSize: '13px', color: 'var(--on-surface-variant)', flex: 1 }}>
                已激活（{info.daysLeft} 天有效）
              </span>
              <Check />
            </>
          ) : (
            <>
              <M3TextField
                size="sm"
                value={codes[level] ?? ''}
                onChange={(v) => setCodes((c) => ({ ...c, [level]: v }))}
                ariaLabel={`${label} 激活密码`}
                placeholder={info.expired ? '输入当期激活密码' : '输入激活密码'}
                style={{ flex: 1, minWidth: '120px', maxWidth: '180px' }}
              />
              <M3Button size="xs" variant="filled" disabled={busy} onClick={() => void doActivate(level)}>
                {info.expired ? '重新激活' : '激活'}
              </M3Button>
            </>
          )}
          {info.expired && (
            <span style={{ fontSize: '12px', color: 'var(--error)', flex: 1 }}>已到期，请重新激活</span>
          )}
        </Row>
      )
    }

    // vip
    return (
      <Row key={level} label={label}>
        {account.perms.vip ? (
          <>
            <span style={{ fontSize: '13px', color: 'var(--on-surface-variant)', flex: 1 }}>已在 VIP 名单</span>
            <Check />
          </>
        ) : (
          <>
            <M3Button size="xs" variant="outlined" disabled={busy} onClick={() => void doMatch()}>
              对照名单
            </M3Button>
            <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)', flex: 1 }}>
              未在名单（满群 21 天活跃，每月 10 位轮换）
            </span>
            {showMailto && (
              <a
                href={`mailto:${VIP_APPLY_EMAIL}?subject=${encodeURIComponent('VIP 申请 - ' + account.account)}&body=${encodeURIComponent('账号：' + account.account + '\n申请 VIP 名额。')}`}
                style={{ fontSize: '12px', color: 'var(--primary)', textDecoration: 'none' }}
              >
                邮件申请 VIP
              </a>
            )}
          </>
        )}
      </Row>
    )
  }

  return (
    <div style={{ width: '100%' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>{PERM_ORDER.map(renderRow)}</div>
      <DevActivationModal
        open={devOpen}
        forced={forced}
        onClose={() => setDevOpen(false)}
        onVerified={() => {
          setDevOpen(false)
          onChanged?.()
        }}
      />
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        flexWrap: 'wrap',
        background: 'var(--surface-container-high)',
        borderRadius: 'var(--shape-md)',
        padding: '10px 14px'
      }}
    >
      <span style={{ width: '96px', flexShrink: 0, fontSize: '13px', fontWeight: 600, color: 'var(--on-surface)' }}>
        {label}
      </span>
      {children}
    </div>
  )
}

function Check() {
  return (
    <span style={{ display: 'inline-flex', color: 'var(--primary)', flexShrink: 0 }}>
      <FiCheck size={18} strokeWidth={2.5} />
    </span>
  )
}
