// 开发者模式（Root 权限）两步激活弹窗（v2.8.0 M3E）：
//   第 1 步：输入数据文件 passwords.mcx 里的 Root 当期密码（服务端可轮换，非写死）。
//   第 2 步：随机填空「X 代表哪一位？请输入完整姓名」（9 题池，故意不做选择题避免送答案）。
// 必须答对第 1 步才能看到第 2 步；两步全对才授予 perms.dev。dev 一次永久、可在设置页手动关闭。
// 非强制弹窗点遮罩取消；强制弹窗（首启引导内）点遮罩不关闭（forced）。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { FiLock, FiX } from 'react-icons/fi'
import { devQuestion, verifyDevQuestion } from '../../../shared/devActivation'
import { parseKeyMuxed } from '../../../shared/mcx'
import { useAccountStore } from '../store/accountStore'
import M3Button from './m3/M3Button'
import M3Dialog from './m3/M3Dialog'
import M3TextField from './m3/M3TextField'

interface Props {
  open: boolean
  onClose: () => void
  /** 验证通过（已授予 dev 权限） */
  onVerified: () => void
  /** 首启引导内的强制弹窗：点遮罩不关闭 */
  forced?: boolean
}

export default function DevActivationModal({ open, onClose, onVerified, forced = false }: Props) {
  const [step, setStep] = useState<1 | 2>(1)
  const [rootPwd, setRootPwd] = useState<string | null>(null)
  const [password, setPassword] = useState('')
  const [question, setQuestion] = useState<{ question: string; expectedLabel: string } | null>(null)
  const [answer, setAnswer] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // 每次打开都回到第 1 步、重新出题并预取 Root 当期密码（离线走 remoteCache）
  useEffect(() => {
    if (!open) return
    setStep(1)
    setPassword('')
    setAnswer('')
    setError('')
    setSubmitting(false)
    setQuestion(devQuestion())
    void useAccountStore
      .getState()
      .fetchRemote()
      .then(({ key }) => {
        const parsed = key ? parseKeyMuxed(key) : null
        setRootPwd(parsed ? (parsed['root'] ?? null) : null)
      })
      .catch(() => setRootPwd(null))
  }, [open])

  const toStep2 = (): void => {
    setError('')
    if (!password) {
      setError('请输入激活密码')
      return
    }
    if (rootPwd == null) {
      setError('无法获取激活密码（离线且无本地缓存），请联网后重试')
      return
    }
    if (password !== rootPwd) {
      setError('激活密码不正确')
      return
    }
    setQuestion(devQuestion())
    setAnswer('')
    setStep(2)
  }

  const onSubmit = (): void => {
    if (!question || submitting) return
    setError('')
    const trimmed = answer.trim()
    if (!trimmed) {
      setError('请填写答案')
      return
    }
    if (!verifyDevQuestion(trimmed, question.expectedLabel)) {
      setError('答案不正确，请重试')
      return
    }
    setSubmitting(true)
    void useAccountStore
      .getState()
      .activate('dev', password)
      .then((r) => {
        setSubmitting(false)
        if (!r.ok) {
          setError(r.err ?? '激活失败')
          return
        }
        onVerified()
      })
      .catch(() => {
        setSubmitting(false)
        setError('激活失败，请重试')
      })
  }

  return (
    <M3Dialog
      open={open}
      onClose={() => {
        if (!forced) onClose()
      }}
      closeOnOverlay={!forced}
      ariaLabel="开发者激活"
      title="开发者激活"
      icon={<FiLock size={20} color="var(--primary)" />}
      headerExtra={
        <M3Button size="xs" variant="text" onClick={onClose} leading={<FiX size={14} />}>
          取消
        </M3Button>
      }
      maxW="460px"
      actions={
        step === 1 ? (
          <M3Button size="s" variant="filled" onClick={toStep2}>
            下一步
          </M3Button>
        ) : (
          <M3Button size="s" variant="filled" disabled={submitting} onClick={onSubmit}>
            {submitting ? '验证中…' : '验证并激活'}
          </M3Button>
        )
      }
    >
      {/* 步骤指示：两步分开，密码通过后才出题 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
        {[1, 2].map((n) => (
          <span
            key={n}
            style={{
              flex: 1,
              height: '4px',
              borderRadius: '999px',
              background: step >= n ? 'var(--primary)' : 'var(--surface-container-highest)',
              transition: 'background .25s ease'
            }}
          />
        ))}
        <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)', marginLeft: '4px', whiteSpace: 'nowrap' }}>
          第 {step} / 2 步
        </span>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {step === 1 ? (
          <motion.div
            key="step1"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.22, ease: [0.05, 0.7, 0.1, 1] }}
          >
            <div style={fieldCard}>
              <span style={{ fontSize: '13px', color: 'var(--on-surface-variant)', fontWeight: 500 }}>
                Root 当期激活密码
              </span>
              <M3TextField
                value={password}
                onChange={setPassword}
                type="text"
                autoFocus
                ariaLabel="Root 当期激活密码"
                placeholder="请输入 Root 当期激活密码"
                size="sm"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') toStep2()
                }}
              />
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="step2"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.22, ease: [0.05, 0.7, 0.1, 1] }}
          >
            <div style={fieldCard}>
              <span style={{ fontSize: '13px', color: 'var(--on-surface-variant)', fontWeight: 500 }}>
                验证问题
              </span>
              <span style={{ fontSize: '16px', fontWeight: 700, color: 'var(--on-surface)' }}>
                {question ? question.question : '正在生成验证题…'}
              </span>
              <M3TextField
                value={answer}
                onChange={setAnswer}
                type="text"
                autoFocus
                ariaLabel="验证答案"
                placeholder="请填写对应的姓名"
                size="sm"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onSubmit()
                }}
              />
              <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>
                填空作答（不作选择题），填写完整姓名。
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {error && (
        <div
          style={{
            marginTop: '12px',
            padding: '8px 12px',
            borderRadius: 'var(--shape-sm)',
            background: 'var(--error-container)',
            color: 'var(--on-error-container)',
            fontSize: '12px',
            lineHeight: '18px'
          }}
        >
          {error}
        </div>
      )}

      <p style={{ margin: '14px 0 0', fontSize: '12px', color: 'var(--on-surface-variant)', textAlign: 'center' }}>
        开发者功能仅供内部测试，请勿泄露激活密码。
      </p>
    </M3Dialog>
  )
}

const fieldCard: React.CSSProperties = {
  padding: '14px',
  borderRadius: 'var(--shape-md)',
  background: 'var(--surface-container-highest)',
  display: 'flex',
  flexDirection: 'column',
  gap: '10px'
}
