// 整屏登录页（v2.7.0，规范 §8.1-§8.5）：
// 品牌区（logo + 应用名 + 副标题随面板切换）+ 三面板互斥（创建/登录/激活权限）+
// 密保设置面板 + 忘记密码（密保找回）面板。面板切换用 hidden（互斥，一次只显一个）。
// 首启引导（无账号）→ 创建 → 密保 →（非正式版）激活 → 进入应用；正式版密保后直接进入。
// 现有账号 → 登录页（记住账号预填 / 冷启自动登入由 store 决策）。
import {
  Box,
  Button,
  Checkbox,
  Flex,
  Heading,
  Input,
  Text,
  useToast
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { permStepPass, permStepTip } from '../../../../shared/account'
import { useAccountStore } from '../../store/accountStore'
import PermsPanel from './PermsPanel'

type Panel = 'create' | 'security' | 'perms' | 'login' | 'forgot'

const SUBTITLE: Record<Panel, string> = {
  create: '创建新账号',
  security: '设置密保问题（用于账号找回）',
  perms: '请激活此版本对应的权限',
  login: '登录你的账号',
  forgot: '忘记密码（经密保找回）'
}

export default function LoginPage() {
  const phase = useAccountStore((s) => s.phase)
  const channel = useAccountStore((s) => s.channel)
  const accounts = useAccountStore((s) => s.accounts)
  const current = useAccountStore((s) => s.current)
  const remembered = useAccountStore((s) => s.remembered)
  const createAccount = useAccountStore((s) => s.createAccount)
  const setSecurityQuestion = useAccountStore((s) => s.setSecurityQuestion)
  const login = useAccountStore((s) => s.login)
  const resetPasswordViaSecurity = useAccountStore((s) => s.resetPasswordViaSecurity)
  const enterApp = useAccountStore((s) => s.enterApp)
  const toast = useToast()

  const [panel, setPanel] = useState<Panel>(phase === 'login' ? 'login' : 'create')
  // 创建
  const [cu, setCu] = useState({ username: '', account: '', password: '' })
  const [secQ, setSecQ] = useState({ question: '', answer: '' })
  // 登录
  const [li, setLi] = useState({ account: '', password: '' })
  const [remember, setRemember] = useState(true)
  // 忘记密码
  const [fg, setFg] = useState({ account: '', answer: '', newPassword: '' })
  const [err, setErr] = useState('')

  // 面板随 store 阶段切换（onboarding → create；login → login）
  useEffect(() => {
    if (phase === 'onboarding') setPanel('create')
    else if (phase === 'login') setPanel('login')
  }, [phase])

  // 登录页预填（§3.2）：remembered → 仅填密码；无预填则手填
  useEffect(() => {
    if (remembered) {
      setLi((v) => ({ ...v, account: remembered }))
      setRemember(true)
    }
  }, [remembered])

  const needActivate = channel !== 'release'

  const doCreate = (): void => {
    setErr('')
    const r = createAccount(cu.username, cu.account, cu.password)
    if (!r.ok) {
      setErr(r.err ?? '创建失败')
      return
    }
    setPanel('security')
  }

  const doSecurity = (): void => {
    setErr('')
    const r = setSecurityQuestion(secQ.question, secQ.answer)
    if (!r.ok) {
      setErr(r.err ?? '设置失败')
      return
    }
    if (needActivate) {
      setPanel('perms')
    } else {
      enterApp()
    }
  }

  const doLogin = (): void => {
    setErr('')
    const r = login(li.account, li.password, remember)
    if (!r.ok) {
      setErr(r.err ?? '登录失败')
      return
    }
    enterApp()
  }

  const doForgot = (): void => {
    setErr('')
    const r = resetPasswordViaSecurity(fg.account, fg.answer, fg.newPassword)
    if (!r.ok) {
      setErr(r.err ?? '重置失败')
      return
    }
    toast({ title: '密码已重置，请用新密码登录', status: 'success', duration: 3000, position: 'top' })
    setLi((v) => ({ ...v, account: fg.account }))
    setPanel('login')
  }

  // 首启引导激活面板门控（§2.4）：下一步仅在满足门槛时可用
  const pass = current ? permStepPass(current, channel) : false

  // 初始化读盘期间先铺纯底（防 create 面板一闪而过）
  if (phase === 'loading') {
    return <Box position="fixed" inset={0} zIndex={1400} bg="var(--surface)" />
  }

  return (
    <Box
      position="fixed"
      inset={0}
      zIndex={1400}
      bg="var(--surface)"
      display="flex"
      flexDirection="column"
      alignItems="center"
      justifyContent="center"
      padding="24px"
      overflow="auto"
      role="dialog"
      aria-modal="true"
      aria-label="账号"
    >
      {/* 品牌区 */}
      <Box display="flex" flexDirection="column" alignItems="center" gap="10px" mb={6}>
        <Text fontSize="30px" fontWeight={700} letterSpacing={1} color="ptext">
          Pointers-BOX
        </Text>
        <Text fontSize="sm" color="ptextmuted" opacity={0.8}>
          {SUBTITLE[panel]}
        </Text>
      </Box>

      <Box w="100%" maxW="380px" display="flex" justifyContent="center">
        <motion.div
          key={panel}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          style={{
            width: '100%',
            background: 'var(--surface-high)',
            border: '1px solid var(--outline-variant)',
            borderRadius: 'var(--shape-lg)',
            padding: '24px',
            boxShadow: 'var(--elev-3)'
          }}
        >
          {/* 创建账号（§8.2） */}
          {panel === 'create' && (
            <Flex direction="column" gap="10px">
              <Heading size="sm" color="ptext" mb={1}>
                创建账号
              </Heading>
              <Input size="sm" maxLength={20} placeholder="用户名（不限）" value={cu.username} onChange={(e) => setCu({ ...cu, username: e.target.value })} />
              <Input size="sm" maxLength={20} placeholder="小写字母和数字（3-20 位，不含特殊符号和中文）" value={cu.account} onChange={(e) => setCu({ ...cu, account: e.target.value.toLowerCase() })} />
              <Input size="sm" maxLength={64} type="password" placeholder="密码（不能含中文）" value={cu.password} onChange={(e) => setCu({ ...cu, password: e.target.value })} />
              {err && <Text fontSize="xs" color="var(--error)">{err}</Text>}
              <Button size="sm" colorScheme="brand" mt={2} onClick={doCreate}>
                下一步
              </Button>
              {accounts.length > 0 && (
                <Button size="xs" variant="ghost" color="ptextmuted" onClick={() => { setErr(''); setPanel('login') }}>
                  已有账号？去登录
                </Button>
              )}
            </Flex>
          )}

          {/* 密保问题设置（§8.3，首启必设） */}
          {panel === 'security' && (
            <Flex direction="column" gap="10px">
              <Heading size="sm" color="ptext" mb={1}>
                设置密保问题
              </Heading>
              <Text fontSize="xs" color="ptextmuted">
                用于账号找回（重置密码）。请牢记答案。
              </Text>
              <Input size="sm" placeholder="密保问题（自由文本）" value={secQ.question} onChange={(e) => setSecQ({ ...secQ, question: e.target.value })} />
              <Input size="sm" type="password" placeholder="密保答案（不能含中文）" value={secQ.answer} onChange={(e) => setSecQ({ ...secQ, answer: e.target.value })} />
              {err && <Text fontSize="xs" color="var(--error)">{err}</Text>}
              <Button size="sm" colorScheme="brand" mt={2} onClick={doSecurity}>
                {needActivate ? '下一步' : '完成'}
              </Button>
            </Flex>
          )}

          {/* 激活权限（§8.4，仅非正式版首启） */}
          {panel === 'perms' && (
            <Flex direction="column" gap="12px">
              <Heading size="sm" color="ptext" mb={1}>
                请激活此版本对应的权限
              </Heading>
              <PermsPanel account={current} showMailto forced onChanged={() => setErr('')} />
              <Text fontSize="xs" color="ptextmuted">
                {permStepTip(channel, pass)}
              </Text>
              {err && <Text fontSize="xs" color="var(--error)">{err}</Text>}
              <Button size="sm" colorScheme="brand" mt={1} isDisabled={!pass} onClick={enterApp}>
                下一步
              </Button>
            </Flex>
          )}

          {/* 登录（§8.5） */}
          {panel === 'login' && (
            <Flex direction="column" gap="10px">
              <Heading size="sm" color="ptext" mb={1}>
                登录你的账号
              </Heading>
              <Input size="sm" placeholder="账号" value={li.account} onChange={(e) => setLi({ ...li, account: e.target.value.toLowerCase() })} />
              <Input size="sm" type="password" placeholder="密码" value={li.password} onChange={(e) => setLi({ ...li, password: e.target.value })} />
              <Checkbox size="sm" colorScheme="brand" isChecked={remember} onChange={(e) => setRemember(e.target.checked)}>
                <Text fontSize="xs" color="ptextmuted">记住账号（下次预填，仅填密码）</Text>
              </Checkbox>
              {err && <Text fontSize="xs" color="var(--error)">{err}</Text>}
              <Button size="sm" colorScheme="brand" mt={1} onClick={doLogin}>
                登录
              </Button>
              <Button size="xs" variant="ghost" color="ptextmuted" onClick={() => { setErr(''); setPanel('forgot') }}>
                忘记密码
              </Button>
              <Button size="xs" variant="ghost" color="ptextmuted" onClick={() => { setErr(''); setPanel('create') }}>
                创建新账号
              </Button>
            </Flex>
          )}

          {/* 忘记密码（§1.5 账号找回） */}
          {panel === 'forgot' && (
            <Flex direction="column" gap="10px">
              <Heading size="sm" color="ptext" mb={1}>
                忘记密码
              </Heading>
              <Text fontSize="xs" color="ptextmuted">
                输入账号，用密保问题验证后重置密码。
              </Text>
              <Input size="sm" placeholder="账号" value={fg.account} onChange={(e) => setFg({ ...fg, account: e.target.value.toLowerCase() })} />
              <Input size="sm" placeholder="密保答案" value={fg.answer} onChange={(e) => setFg({ ...fg, answer: e.target.value })} />
              <Input size="sm" type="password" placeholder="新密码（不能含中文）" value={fg.newPassword} onChange={(e) => setFg({ ...fg, newPassword: e.target.value })} />
              {err && <Text fontSize="xs" color="var(--error)">{err}</Text>}
              <Button size="sm" colorScheme="brand" mt={1} onClick={doForgot}>
                重置密码
              </Button>
              <Button size="xs" variant="ghost" color="ptextmuted" onClick={() => { setErr(''); setPanel('login') }}>
                返回登录
              </Button>
            </Flex>
          )}
        </motion.div>
      </Box>
    </Box>
  )
}

