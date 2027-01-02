// 设置 → 账号管理子页（v2.8.0 M3E，规范 §8.8）：
// 账号列表（当前登录标记 / 切换 / 删除；切换验密码、删除双字段核对）
// + 修改密保问题（§1.5）+ 账号找回（经密保重置密码，§1.5）。
import { useToast } from '@chakra-ui/react'
import { useState } from 'react'
import { FiCheck } from 'react-icons/fi'
import type { Account } from '../../../../shared/account'
import { useAccountStore } from '../../store/accountStore'
import M3Button from '../m3/M3Button'
import M3Card from '../m3/M3Card'
import M3Dialog from '../m3/M3Dialog'
import M3TextField from '../m3/M3TextField'
import M3TopBar from '../m3/M3TopBar'

type Dialog = { kind: 'switch' | 'delete'; account: string } | null

const CARD_TITLE: React.CSSProperties = {
  fontSize: '13px',
  color: 'var(--primary)',
  fontWeight: 600,
  marginBottom: '10px'
}

export default function AccountsPage({ onBack }: { onBack: () => void }) {
  const accounts = useAccountStore((s) => s.accounts)
  const current = useAccountStore((s) => s.current)
  const switchAccount = useAccountStore((s) => s.switchAccount)
  const removeAccount = useAccountStore((s) => s.removeAccount)
  const logout = useAccountStore((s) => s.logout)
  const resetPasswordViaSecurity = useAccountStore((s) => s.resetPasswordViaSecurity)
  const setSecurityQuestion = useAccountStore((s) => s.setSecurityQuestion)
  const toast = useToast()

  const [dialog, setDialog] = useState<Dialog>(null)
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')

  const [sec, setSec] = useState({ question: '', answer: '' })
  const [rec, setRec] = useState({ account: '', answer: '', newPassword: '' })

  const closeDialog = (): void => {
    setDialog(null)
    setPw('')
    setErr('')
  }

  const doConfirm = (): void => {
    if (!dialog) return
    setErr('')
    if (dialog.kind === 'switch') {
      const r = switchAccount(dialog.account, pw)
      if (!r.ok) {
        setErr(r.err ?? '切换失败')
        return
      }
      toast({ title: '已切换账号', status: 'success', duration: 2000, position: 'top' })
      closeDialog()
    } else {
      const r = removeAccount(dialog.account, pw)
      if (!r.ok) {
        setErr(r.err ?? '删除失败')
        return
      }
      toast({ title: '账号已删除', status: 'success', duration: 2000, position: 'top' })
      closeDialog()
      if (r.loggedOut) onBack()
    }
  }

  const doModifySec = (): void => {
    const r = setSecurityQuestion(sec.question, sec.answer)
    if (!r.ok) {
      toast({ title: r.err ?? '修改失败', status: 'error', duration: 3000, position: 'top' })
      return
    }
    toast({ title: '密保问题已更新', status: 'success', duration: 2000, position: 'top' })
    setSec({ question: '', answer: '' })
  }

  const doRecover = (): void => {
    const r = resetPasswordViaSecurity(rec.account, rec.answer, rec.newPassword)
    if (!r.ok) {
      toast({ title: r.err ?? '重置失败', status: 'error', duration: 3000, position: 'top' })
      return
    }
    toast({ title: '密码已重置', status: 'success', duration: 2000, position: 'top' })
    setRec({ account: '', answer: '', newPassword: '' })
  }

  const Row = (a: Account): React.ReactNode => {
    const isCurrent = current?.account === a.account
    return (
      <div
        key={a.account}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          padding: '12px 14px',
          borderRadius: 'var(--shape-md)',
          background: 'var(--surface-container-highest)'
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontSize: '14px',
              fontWeight: 600,
              color: 'var(--on-surface)',
              whiteSpace: 'normal',
              wordBreak: 'break-word'
            }}
          >
            {a.username || a.account}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>{a.account}</div>
        </div>
        {isCurrent ? (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              color: 'var(--primary)',
              fontSize: '12px',
              fontWeight: 600
            }}
          >
            <FiCheck size={14} /> 当前登录
          </span>
        ) : (
          <div style={{ display: 'flex', gap: '8px' }}>
            <M3Button
              size="xs"
              variant="outlined"
              onClick={() => {
                setErr('')
                setPw('')
                setDialog({ kind: 'switch', account: a.account })
              }}
            >
              切换
            </M3Button>
            <M3Button
              size="xs"
              variant="outlined"
              onClick={() => {
                setErr('')
                setPw('')
                setDialog({ kind: 'delete', account: a.account })
              }}
              style={{ color: 'var(--error)' }}
            >
              删除
            </M3Button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div style={{ paddingBottom: '24px', maxWidth: '820px' }}>
      <M3TopBar title="账号管理" onBack={onBack} backLabel="返回设置" mb={16} />

      {/* 账号列表 */}
      <M3Card padding="18px" style={{ marginBottom: '16px' }}>
        <div style={CARD_TITLE}>账号列表</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>{accounts.map(Row)}</div>
        {current && (
          <M3Button
            size="xs"
            variant="text"
            style={{ marginTop: '8px' }}
            onClick={() => {
              logout()
              onBack()
            }}
          >
            退出登录
          </M3Button>
        )}
      </M3Card>

      {/* 修改密保问题 */}
      <M3Card padding="18px" style={{ marginBottom: '16px' }}>
        <div style={CARD_TITLE}>修改密保问题</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <M3TextField
            size="sm"
            placeholder="密保问题"
            ariaLabel="密保问题"
            value={sec.question}
            onChange={(v) => setSec({ ...sec, question: v })}
          />
          <M3TextField
            size="sm"
            type="password"
            placeholder="密保答案"
            ariaLabel="密保答案"
            value={sec.answer}
            onChange={(v) => setSec({ ...sec, answer: v })}
          />
          <M3Button size="s" variant="filled" onClick={doModifySec} style={{ alignSelf: 'flex-start' }}>
            保存密保
          </M3Button>
        </div>
      </M3Card>

      {/* 账号找回（经密保重置密码） */}
      <M3Card padding="18px">
        <div style={CARD_TITLE}>账号找回（重置密码）</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <M3TextField
            size="sm"
            placeholder="账号"
            ariaLabel="账号"
            value={rec.account}
            onChange={(v) => setRec({ ...rec, account: v.toLowerCase() })}
          />
          <M3TextField
            size="sm"
            placeholder="密保答案"
            ariaLabel="密保答案"
            value={rec.answer}
            onChange={(v) => setRec({ ...rec, answer: v })}
          />
          <M3TextField
            size="sm"
            type="password"
            placeholder="新密码"
            ariaLabel="新密码"
            value={rec.newPassword}
            onChange={(v) => setRec({ ...rec, newPassword: v })}
          />
          <M3Button size="s" variant="filled" onClick={doRecover} style={{ alignSelf: 'flex-start' }}>
            重置密码
          </M3Button>
        </div>
      </M3Card>

      {/* 切换/删除确认弹窗 */}
      <M3Dialog
        open={dialog !== null}
        onClose={closeDialog}
        ariaLabel={dialog?.kind === 'switch' ? '切换账号' : '删除账号'}
        title={dialog?.kind === 'switch' ? '切换账号' : '删除账号'}
        maxW="420px"
        actions={
          <>
            <M3Button size="s" variant="text" onClick={closeDialog}>
              取消
            </M3Button>
            <M3Button size="s" variant={dialog?.kind === 'delete' ? 'danger' : 'filled'} onClick={doConfirm}>
              {dialog?.kind === 'switch' ? '确认切换' : '确认删除'}
            </M3Button>
          </>
        }
      >
        {dialog && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <p style={{ margin: 0, fontSize: '13px', lineHeight: '20px', color: 'var(--on-surface-variant)' }}>
              {dialog.kind === 'switch'
                ? `请输入「${dialog.account}」的密码以切换。`
                : '删除需核对账号 + 密码双字段（防误删）。'}
            </p>
            {dialog.kind === 'delete' && (
              <M3TextField size="sm" value={dialog.account} onChange={() => {}} readOnly ariaLabel="账号" />
            )}
            <M3TextField
              size="sm"
              type="password"
              placeholder="密码"
              ariaLabel="密码"
              value={pw}
              onChange={setPw}
              onKeyDown={(e) => {
                if (e.key === 'Enter') doConfirm()
              }}
            />
            {err && <span style={{ fontSize: '12px', color: 'var(--error)' }}>{err}</span>}
          </div>
        )}
      </M3Dialog>
    </div>
  )
}
