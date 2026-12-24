// 设置 → 账号管理子页（v2.7.0，规范 §8.8）：
// 账号列表（当前登录标记 / 切换 / 删除；切换验密码、删除双字段核对）
// + 修改密保问题（§1.5）+ 账号找回（经密保重置密码，§1.5）。
import { Box, Button, Flex, Heading, Input, Text, useToast } from '@chakra-ui/react'
import { useState } from 'react'
import { FiArrowLeft, FiCheck } from 'react-icons/fi'
import type { Account } from '../../../../shared/account'
import { useAccountStore } from '../../store/accountStore'

type Dialog = { kind: 'switch' | 'delete'; account: string } | null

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

  const closeDialog = (): void => { setDialog(null); setPw(''); setErr('') }

  const doConfirm = (): void => {
    if (!dialog) return
    setErr('')
    if (dialog.kind === 'switch') {
      const r = switchAccount(dialog.account, pw)
      if (!r.ok) { setErr(r.err ?? '切换失败'); return }
      toast({ title: '已切换账号', status: 'success', duration: 2000, position: 'top' })
      closeDialog()
    } else {
      const r = removeAccount(dialog.account, pw)
      if (!r.ok) { setErr(r.err ?? '删除失败'); return }
      toast({ title: '账号已删除', status: 'success', duration: 2000, position: 'top' })
      closeDialog()
      if (r.loggedOut) onBack()
    }
  }

  const doModifySec = (): void => {
    const r = setSecurityQuestion(sec.question, sec.answer)
    if (!r.ok) { toast({ title: r.err ?? '修改失败', status: 'error', duration: 3000, position: 'top' }); return }
    toast({ title: '密保问题已更新', status: 'success', duration: 2000, position: 'top' })
    setSec({ question: '', answer: '' })
  }

  const doRecover = (): void => {
    const r = resetPasswordViaSecurity(rec.account, rec.answer, rec.newPassword)
    if (!r.ok) { toast({ title: r.err ?? '重置失败', status: 'error', duration: 3000, position: 'top' }); return }
    toast({ title: '密码已重置', status: 'success', duration: 2000, position: 'top' })
    setRec({ account: '', answer: '', newPassword: '' })
  }

  const Row = (a: Account): React.ReactNode => {
    const isCurrent = current?.account === a.account
    return (
      <Flex key={a.account} align="center" gap={3} p={3} borderRadius="var(--shape-md)" border="1px solid var(--outline-variant)" bg="var(--surface-high)">
        <Box flex="1" minW={0}>
          <Text fontSize="sm" fontWeight={600} color="ptext" noOfLines={1}>{a.username || a.account}</Text>
          <Text fontSize="xs" color="ptextmuted" noOfLines={1}>{a.account}</Text>
        </Box>
        {isCurrent ? (
          <Flex align="center" gap={1} color="var(--primary)" fontSize="xs" fontWeight={600}>
            <FiCheck size={14} /> 当前登录
          </Flex>
        ) : (
          <Flex gap={2}>
            <Button size="xs" variant="outline" borderColor="pborder" color="pprimary" onClick={() => { setErr(''); setPw(''); setDialog({ kind: 'switch', account: a.account }) }}>切换</Button>
            <Button size="xs" variant="outline" borderColor="pborder" color="red.300" onClick={() => { setErr(''); setPw(''); setDialog({ kind: 'delete', account: a.account }) }}>删除</Button>
          </Flex>
        )}
      </Flex>
    )
  }

  return (
    <Box p={6} maxW="820px">
      <Flex align="center" gap={3} mb={5}>
        <Button size="sm" leftIcon={<FiArrowLeft />} variant="outline" borderColor="pborder" color="ptext" onClick={onBack}>返回设置</Button>
        <Heading size="md" color="ptext">账号管理</Heading>
      </Flex>

      {/* 账号列表 */}
      <Box mb={5}>
        <Text fontSize="sm" color="pprimary" fontWeight={600} mb={2}>账号列表</Text>
        <Flex direction="column" gap={2}>
          {accounts.map(Row)}
        </Flex>
        {current && (
          <Button size="sm" variant="ghost" color="ptextmuted" mt={2} onClick={() => { logout(); onBack() }}>
            退出登录
          </Button>
        )}
      </Box>

      {/* 修改密保问题 */}
      <Box mb={5} p={4} borderRadius="var(--shape-md)" border="1px solid var(--outline-variant)">
        <Text fontSize="sm" color="pprimary" fontWeight={600} mb={2}>修改密保问题</Text>
        <Flex direction="column" gap={2}>
          <Input size="sm" placeholder="密保问题" value={sec.question} onChange={(e) => setSec({ ...sec, question: e.target.value })} />
          <Input size="sm" type="password" placeholder="密保答案（不能含中文）" value={sec.answer} onChange={(e) => setSec({ ...sec, answer: e.target.value })} />
          <Button size="sm" colorScheme="brand" alignSelf="flex-start" onClick={doModifySec}>保存密保</Button>
        </Flex>
      </Box>

      {/* 账号找回（经密保重置密码） */}
      <Box p={4} borderRadius="var(--shape-md)" border="1px solid var(--outline-variant)">
        <Text fontSize="sm" color="pprimary" fontWeight={600} mb={2}>账号找回（重置密码）</Text>
        <Flex direction="column" gap={2}>
          <Input size="sm" placeholder="账号" value={rec.account} onChange={(e) => setRec({ ...rec, account: e.target.value.toLowerCase() })} />
          <Input size="sm" placeholder="密保答案" value={rec.answer} onChange={(e) => setRec({ ...rec, answer: e.target.value })} />
          <Input size="sm" type="password" placeholder="新密码（不能含中文）" value={rec.newPassword} onChange={(e) => setRec({ ...rec, newPassword: e.target.value })} />
          <Button size="sm" colorScheme="brand" alignSelf="flex-start" onClick={doRecover}>重置密码</Button>
        </Flex>
      </Box>

      {/* 切换/删除确认弹窗 */}
      {dialog && (
        <Box position="fixed" inset={0} zIndex={1300} className="pbox-modal-overlay" display="flex" alignItems="center" justifyContent="center" padding="1rem" onClick={closeDialog}>
          <Box className="pbox-modal-panel" w="100%" maxW="420px" p={6} onClick={(e) => e.stopPropagation()}>
            <Heading size="sm" color="ptext" mb={1}>{dialog.kind === 'switch' ? '切换账号' : '删除账号'}</Heading>
            <Text fontSize="xs" color="ptextmuted" mb={3}>
              {dialog.kind === 'switch' ? `请输入「${dialog.account}」的密码以切换。` : `删除需核对账号 + 密码双字段（防误删）。`}
            </Text>
            {dialog.kind === 'delete' && (
              <Input size="sm" mb={2} placeholder="账号" value={dialog.account} isReadOnly />
            )}
            <Input size="sm" type="password" placeholder="密码" value={pw} onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') doConfirm() }} />
            {err && <Text fontSize="xs" color="var(--error)" mt={2}>{err}</Text>}
            <Flex justify="flex-end" gap={2} mt={4}>
              <Button size="sm" variant="ghost" color="ptextmuted" onClick={closeDialog}>取消</Button>
              <Button size="sm" colorScheme={dialog.kind === 'delete' ? 'red' : 'brand'} onClick={doConfirm}>
                {dialog.kind === 'switch' ? '确认切换' : '确认删除'}
              </Button>
            </Flex>
          </Box>
        </Box>
      )}
    </Box>
  )
}
