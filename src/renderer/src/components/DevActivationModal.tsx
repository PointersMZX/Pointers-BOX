// 开发者模式（Root 权限）两步激活弹窗（v2.7.0，规范 §5.3/§8.9）：
//   第 1 步：输入数据文件 passwords.mcx 里的 Root 当期密码（服务端可轮换，非写死）。
//   第 2 步：随机填空「X 代表哪一位？请输入完整姓名」（9 题池，故意不做选择题避免送答案）。
// 必须答对第 1 步才能看到第 2 步；两步全对才授予 perms.dev。dev 一次永久、可在设置页手动关闭。
// 非强制弹窗点遮罩取消；强制弹窗（首启引导内）点遮罩不关闭（forced）。
import { Box, Button, Flex, Input, Text } from '@chakra-ui/react'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { FiLock, FiX } from 'react-icons/fi'
import { devQuestion, verifyDevQuestion } from '../../../shared/devActivation'
import { parseKeyMuxed } from '../../../shared/mcx'
import { useAccountStore } from '../store/accountStore'
import { SPRING } from '../theme/motion'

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

  const cardBg = 'var(--surface-highest)'
  const cardBorder = 'var(--outline-variant)'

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
    // 进入第 2 步时重新抽题，避免停留在页面上被反复盯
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
    // 两步全对才授予：经 store 统一落盘（activate 会再核对 Root 当期密码）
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
    <AnimatePresence>
      {open && (
        <motion.div
          key="dev-activation"
          className="pbox-modal-overlay"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1300,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.24, ease: 'easeIn' } }}
          onClick={forced ? undefined : onClose}
          role="dialog"
          aria-modal="true"
          aria-label="开发者激活"
        >
          <motion.div
            className="pbox-modal-panel"
            style={{
              width: '100%',
              maxWidth: '460px',
              maxHeight: '86vh',
              display: 'flex',
              flexDirection: 'column',
              overflowY: 'auto'
            }}
            initial={{ scale: 0.94, opacity: 0, y: 16 }}
            animate={{ scale: 1, opacity: 1, y: 0, transition: { ...SPRING.settle } }}
            exit={{ scale: 0.96, opacity: 0, transition: { duration: 0.18, ease: 'easeIn' } }}
            onClick={(e) => e.stopPropagation()}
          >
            <Flex align="center" justify="space-between" p={5} px={6} mb={2}>
              <Text fontSize="lg" fontWeight="bold" color="ptext">
                开发者激活
              </Text>
              <Button size="xs" variant="ghost" color="ptextmuted" onClick={onClose} leftIcon={<FiX size={16} />}>
                取消
              </Button>
            </Flex>

            {/* 步骤指示：两步分开，密码通过后才出题 */}
            <Flex align="center" gap={2} px={6} mb={4}>
              {[1, 2].map((n) => (
                <Box
                  key={n}
                  flex="1"
                  h="4px"
                  borderRadius="full"
                  bg={step >= n ? 'var(--primary)' : 'pborder'}
                  transition="background .25s ease"
                />
              ))}
              <Text fontSize="xs" color="ptextmuted" ml={1}>
                第 {step} / 2 步
              </Text>
            </Flex>

            <AnimatePresence mode="wait" initial={false}>
              {step === 1 ? (
                <motion.div
                  key="step1"
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  transition={{ duration: 0.22, ease: 'easeOut' }}
                >
                  <Box mx={6} p={4} borderRadius="14px" borderWidth="1px" borderColor={cardBorder} bg={cardBg}>
                    <Flex align="center" gap={2} mb={1.5}>
                      <FiLock size={14} color="var(--primary)" />
                      <Text fontSize="sm" color="pprimarymuted" fontWeight={500}>
                        Root 当期激活密码
                      </Text>
                    </Flex>
                    <Input
                      size="sm"
                      value={password}
                      type="text"
                      autoFocus
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="请输入 Root 当期激活密码"
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') toStep2()
                      }}
                    />
                  </Box>
                </motion.div>
              ) : (
                <motion.div
                  key="step2"
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  transition={{ duration: 0.22, ease: 'easeOut' }}
                >
                  <Box mx={6} p={4} borderRadius="14px" borderWidth="1px" borderColor={cardBorder} bg={cardBg}>
                    <Text fontSize="sm" color="pprimarymuted" mb={1.5} fontWeight={500}>
                      验证问题
                    </Text>
                    <Text fontSize="md" color="ptext" fontWeight="bold" mb={2}>
                      {question ? question.question : '正在生成验证题…'}
                    </Text>
                    <Input
                      size="sm"
                      value={answer}
                      type="text"
                      autoFocus
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="请填写对应的姓名"
                      onChange={(e) => setAnswer(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') onSubmit()
                      }}
                    />
                    <Text fontSize="xs" color="ptextmuted" mt={2}>
                      填空作答（不作选择题），填写完整姓名。
                    </Text>
                  </Box>
                </motion.div>
              )}
            </AnimatePresence>

            {error && (
              <Text
                mx={6}
                fontSize="xs"
                color="var(--error)"
                mt={3}
                p={2}
                borderRadius="6px"
                borderWidth="1px"
                borderColor="var(--outline-variant)"
              >
                {error}
              </Text>
            )}

            <Flex gap={3} mt={4} px={6} justify="flex-end">
              {step === 1 ? (
                <Button size="sm" colorScheme="brand" onClick={toStep2}>
                  下一步
                </Button>
              ) : (
                <Button size="sm" colorScheme="brand" onClick={onSubmit} isLoading={submitting}>
                  验证并激活
                </Button>
              )}
            </Flex>
            <Text fontSize="xs" color="ptextmuted" mt={3} mb={4} textAlign="center">
              开发者功能仅供内部测试，请勿泄露激活密码。
            </Text>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
