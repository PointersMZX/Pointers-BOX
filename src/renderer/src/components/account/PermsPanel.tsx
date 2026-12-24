// 激活权限面板（v2.7.0，规范 §8.4/§8.7）：
// 四权限从高到低列出（开发者模式 / Alpha / VIP / Beta）。
// 每行：权限名 + 激活控件（按钮/输入框）+ 状态 + 勾选标记（已激活打勾）。
// dev：两步弹窗；alpha/beta：密码输入 + 激活/重新激活；vip：对照名单或邮件申请。
// 首启引导（showMailto）在 VIP 未命中时额外给出 mailto 申请链接（一次性激活流程）。
// 首启引导（forced）内 dev 弹窗点遮罩不关闭。
import { Box, Button, Flex, Input, Text } from '@chakra-ui/react'
import { useState } from 'react'
import {
  PERM_LABEL,
  PERM_ORDER,
  PERM_WINDOW_DAYS,
  VIP_APPLY_EMAIL,
  type Account,
  type PermLevel
} from '../../../../shared/account'
import { useAccountStore } from '../../store/accountStore'
import { useToast } from '@chakra-ui/react'
import DevActivationModal from '../DevActivationModal'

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
              <Text fontSize="sm" color="ptextmuted" flex="1">
                已激活
              </Text>
              <Check />
            </>
          ) : (
            <Button size="sm" variant="outline" borderColor="pborder" color="pprimary" onClick={() => setDevOpen(true)}>
              激活
            </Button>
          )}
        </Row>
      )
    }

    if (level === 'alpha' || level === 'beta') {
      return (
        <Row key={level} label={label}>
          {info.live ? (
            <>
              <Text fontSize="sm" color="ptextmuted" flex="1">
                已激活（{info.daysLeft} 天有效）
              </Text>
              <Check />
            </>
          ) : (
            <>
              <Input
                size="sm"
                flex="1"
                maxW="150px"
                value={codes[level] ?? ''}
                placeholder={info.expired ? '输入当期激活密码' : '输入激活密码'}
                onChange={(e) => setCodes((c) => ({ ...c, [level]: e.target.value }))}
              />
              <Button
                size="sm"
                colorScheme="brand"
                isLoading={busy}
                onClick={() => void doActivate(level)}
              >
                {info.expired ? '重新激活' : '激活'}
              </Button>
            </>
          )}
          {info.expired && <Text fontSize="xs" color="var(--error)" flex="1">已到期，请重新激活</Text>}
        </Row>
      )
    }

    // vip
    return (
      <Row key={level} label={label}>
        {account.perms.vip ? (
          <>
            <Text fontSize="sm" color="ptextmuted" flex="1">
              已在 VIP 名单
            </Text>
            <Check />
          </>
        ) : (
          <>
            <Button size="sm" variant="outline" borderColor="pborder" color="pprimary" isLoading={busy} onClick={() => void doMatch()}>
              对照名单
            </Button>
            <Text fontSize="xs" color="ptextmuted" flex="1">
              未在名单（满群 21 天活跃，每月 10 位轮换）
            </Text>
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
    <Box w="100%">
      <Flex direction="column" gap="10px">
        {PERM_ORDER.map(renderRow)}
      </Flex>
      <DevActivationModal
        open={devOpen}
        forced={forced}
        onClose={() => setDevOpen(false)}
        onVerified={() => {
          setDevOpen(false)
          onChanged?.()
        }}
      />
    </Box>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Flex
      align="center"
      gap="10px"
      bg="var(--surface-high)"
      border="1px solid var(--outline-variant)"
      borderRadius="var(--shape-md)"
      padding="10px 14px"
    >
      <Text w="96px" flexShrink={0} fontSize="sm" fontWeight={600} color="ptext">
        {label}
      </Text>
      {children}
    </Flex>
  )
}

function Check() {
  return (
    <Text fontSize="md" fontWeight={700} color="var(--primary)" flexShrink={0}>
      ✓
    </Text>
  )
}
