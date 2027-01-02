// 整屏登录页（v2.8.0 M3E，规范 §8.1-§8.5）：
// 品牌区（产品 Logo + 应用名 + 副标题随面板切换）+ 三面板互斥（创建/登录/激活权限）+
// 密保设置面板 + 忘记密码（密保找回）面板。
// 首启引导（无账号）→ 创建 → 密保 →（非正式版）激活 → 进入应用；正式版密保后直接进入。
// 现有账号 → 登录页（记住账号预填 / 冷启自动登入由 store 决策）。
import { useToast } from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { FiCheck } from 'react-icons/fi'
import { permStepPass, permStepTip } from '../../../../shared/account'
import { useAccountStore } from '../../store/accountStore'
import PermsPanel from './PermsPanel'
import M3Button from '../m3/M3Button'
import M3TextField from '../m3/M3TextField'
import logoUrl from '../../assets/logo.png'

type Panel = 'create' | 'security' | 'perms' | 'login' | 'forgot'

const SUBTITLE: Record<Panel, string> = {
  create: '创建新账号',
  security: '设置密保问题（用于账号找回）',
  perms: '请激活此版本对应的权限',
  login: '登录你的账号',
  forgot: '忘记密码（经密保找回）'
}

const ERR: React.CSSProperties = { fontSize: '12px', lineHeight: '18px', color: 'var(--error)' }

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

  useEffect(() => {
    if (phase === 'onboarding') setPanel('create')
    else if (phase === 'login') setPanel('login')
  }, [phase])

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

  const pass = current ? permStepPass(current, channel) : false

  if (phase === 'loading') {
    return <div style={{ position: 'fixed', inset: 0, zIndex: 1400, background: 'var(--surface)' }} />
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="账号"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1400,
        background: 'var(--surface)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        overflow: 'auto'
      }}
    >
      {/* 品牌区：产品 Logo（resources/icons 派生）+ 应用名 + 副标题 */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', marginBottom: '24px' }}>
        <img
          src={logoUrl}
          alt="Pointers-BOX"
          width={56}
          height={56}
          draggable={false}
          style={{
            display: 'block',
            width: '56px',
            height: '56px',
            borderRadius: '16px',
            boxShadow: 'var(--elev-2)'
          }}
        />
        <div style={{ fontSize: '28px', lineHeight: '36px', fontWeight: 700, color: 'var(--on-surface)', letterSpacing: '0.02em' }}>
          Pointers-BOX
        </div>
        <div style={{ fontSize: '13px', color: 'var(--on-surface-variant)' }}>{SUBTITLE[panel]}</div>
      </div>

      <div style={{ width: '100%', maxWidth: '380px', display: 'flex', justifyContent: 'center' }}>
        <motion.div
          key={panel}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.05, 0.7, 0.1, 1] }}
          style={{
            width: '100%',
            background: 'var(--surface-container-high)',
            borderRadius: 'var(--shape-xl)',
            padding: '24px',
            boxShadow: 'var(--elev-3)'
          }}
        >
          {/* 创建账号（§8.2） */}
          {panel === 'create' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ fontSize: '18px', fontWeight: 600, color: 'var(--on-surface)' }}>创建账号</div>
              <M3TextField
                value={cu.username}
                onChange={(v) => setCu({ ...cu, username: v })}
                maxLength={20}
                placeholder="用户名（不限）"
                ariaLabel="用户名"
                size="sm"
              />
              <M3TextField
                value={cu.account}
                onChange={(v) => setCu({ ...cu, account: v.toLowerCase() })}
                maxLength={20}
                placeholder="小写字母和数字（3-20 位，不含特殊符号和中文）"
                ariaLabel="账号"
                size="sm"
              />
              <M3TextField
                value={cu.password}
                onChange={(v) => setCu({ ...cu, password: v })}
                maxLength={64}
                type="password"
                placeholder="密码"
                ariaLabel="密码"
                size="sm"
              />
              {err && <span style={ERR}>{err}</span>}
              <M3Button size="s" variant="filled" fullWidth onClick={doCreate} style={{ marginTop: '4px' }}>
                下一步
              </M3Button>
              {accounts.length > 0 && (
                <M3Button
                  size="xs"
                  variant="text"
                  onClick={() => {
                    setErr('')
                    setPanel('login')
                  }}
                >
                  已有账号？去登录
                </M3Button>
              )}
            </div>
          )}

          {/* 密保问题设置（§8.3，首启必设） */}
          {panel === 'security' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ fontSize: '18px', fontWeight: 600, color: 'var(--on-surface)' }}>设置密保问题</div>
              <span style={{ fontSize: '12px', lineHeight: '18px', color: 'var(--on-surface-variant)' }}>
                用于账号找回（重置密码）。请牢记答案。
              </span>
              <M3TextField
                value={secQ.question}
                onChange={(v) => setSecQ({ ...secQ, question: v })}
                placeholder="密保问题（自由文本）"
                ariaLabel="密保问题"
                size="sm"
              />
              <M3TextField
                value={secQ.answer}
                onChange={(v) => setSecQ({ ...secQ, answer: v })}
                type="password"
                placeholder="密保答案"
                ariaLabel="密保答案"
                size="sm"
              />
              {err && <span style={ERR}>{err}</span>}
              <M3Button size="s" variant="filled" fullWidth onClick={doSecurity} style={{ marginTop: '4px' }}>
                {needActivate ? '下一步' : '完成'}
              </M3Button>
            </div>
          )}

          {/* 激活权限（§8.4，仅非正式版首启） */}
          {panel === 'perms' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ fontSize: '18px', fontWeight: 600, color: 'var(--on-surface)' }}>
                请激活此版本对应的权限
              </div>
              <PermsPanel account={current} showMailto forced onChanged={() => setErr('')} />
              <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>
                {permStepTip(channel, pass)}
              </span>
              {err && <span style={ERR}>{err}</span>}
              <M3Button size="s" variant="filled" fullWidth disabled={!pass} onClick={enterApp}>
                下一步
              </M3Button>
            </div>
          )}

          {/* 登录（§8.5） */}
          {panel === 'login' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ fontSize: '18px', fontWeight: 600, color: 'var(--on-surface)' }}>登录你的账号</div>
              <M3TextField
                value={li.account}
                onChange={(v) => setLi({ ...li, account: v.toLowerCase() })}
                placeholder="账号"
                ariaLabel="账号"
                size="sm"
              />
              <M3TextField
                value={li.password}
                onChange={(v) => setLi({ ...li, password: v })}
                type="password"
                placeholder="密码"
                ariaLabel="密码"
                size="sm"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') doLogin()
                }}
              />
              <button
                type="button"
                role="checkbox"
                aria-checked={remember}
                onClick={() => setRemember(!remember)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: 'transparent',
                  border: 'none',
                  padding: '2px 0',
                  cursor: 'pointer',
                  textAlign: 'left'
                }}
              >
                <span
                  aria-hidden
                  style={{
                    width: '18px',
                    height: '18px',
                    borderRadius: '4px',
                    border: remember ? 'none' : '2px solid var(--outline)',
                    background: remember ? 'var(--primary)' : 'transparent',
                    display: 'grid',
                    placeItems: 'center',
                    color: 'var(--on-primary)',
                    flexShrink: 0
                  }}
                >
                  {remember && <FiCheck size={12} strokeWidth={3} />}
                </span>
                <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>
                  记住账号（下次预填，仅填密码）
                </span>
              </button>
              {err && <span style={ERR}>{err}</span>}
              <M3Button size="s" variant="filled" fullWidth onClick={doLogin}>
                登录
              </M3Button>
              <M3Button
                size="xs"
                variant="text"
                onClick={() => {
                  setErr('')
                  setPanel('forgot')
                }}
              >
                忘记密码
              </M3Button>
              <M3Button
                size="xs"
                variant="text"
                onClick={() => {
                  setErr('')
                  setPanel('create')
                }}
              >
                创建新账号
              </M3Button>
            </div>
          )}

          {/* 忘记密码（§1.5 账号找回） */}
          {panel === 'forgot' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ fontSize: '18px', fontWeight: 600, color: 'var(--on-surface)' }}>忘记密码</div>
              <span style={{ fontSize: '12px', lineHeight: '18px', color: 'var(--on-surface-variant)' }}>
                输入账号，用密保问题验证后重置密码。
              </span>
              <M3TextField
                value={fg.account}
                onChange={(v) => setFg({ ...fg, account: v.toLowerCase() })}
                placeholder="账号"
                ariaLabel="账号"
                size="sm"
              />
              <M3TextField
                value={fg.answer}
                onChange={(v) => setFg({ ...fg, answer: v })}
                placeholder="密保答案"
                ariaLabel="密保答案"
                size="sm"
              />
              <M3TextField
                value={fg.newPassword}
                onChange={(v) => setFg({ ...fg, newPassword: v })}
                type="password"
                placeholder="新密码"
                ariaLabel="新密码"
                size="sm"
              />
              {err && <span style={ERR}>{err}</span>}
              <M3Button size="s" variant="filled" fullWidth onClick={doForgot}>
                重置密码
              </M3Button>
              <M3Button
                size="xs"
                variant="text"
                onClick={() => {
                  setErr('')
                  setPanel('login')
                }}
              >
                返回登录
              </M3Button>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  )
}
