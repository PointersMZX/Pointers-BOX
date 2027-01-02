import { animate, motion, useMotionValue, useTransform } from 'framer-motion'
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type TouchEvent as ReactTouchEvent
} from 'react'
import { FiArrowDown } from 'react-icons/fi'
import { canStartPull, dampedPull, shouldTakeOverGesture } from '../utils/ptrGesture'
import M3LoadingIndicator from './m3/M3LoadingIndicator'

interface Props {
  /** 下拉刷新回调（异步）；完成后自动收起指示器 */
  onRefresh: () => Promise<void> | void
  children: ReactNode
}

type Phase = 'idle' | 'pulling' | 'loading' | 'rippling'

const THRESHOLD = 72 // 触发刷新的下拉距离
const START_AT = 10 // 接管手势前的容忍位移（小于它视为点击/轻扫）
const RESIST = 0.55 // 阻尼系数（跟手但带阻力）

/**
 * M3E 下拉刷新（v2.8.0）：
 * 1. 手势只能从空白区域发起（pointerdown 命中交互元素/资源卡片则不启动）；
 * 2. 触摸端：下拉超过 START_AT 后 preventDefault 接管手势；
 * 3. 指示器 = M3 色调小圆盘（surfaceContainerHigh + 海拔 2）：下拉时箭头旋转，
 *    加载中显示 M3E 形状变形加载指示器，完成时扩散波纹。
 */
export default function GlassPullRefresh({ onRefresh, children }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const phaseRef = useRef<Phase>('idle')
  const startYRef = useRef(0)
  const pullingRef = useRef(false)
  const suppressClickRef = useRef(false)
  const [phase, setPhase] = useState<Phase>('idle')

  const pull = useMotionValue(0)
  const discScale = useTransform(pull, [0, THRESHOLD, 130], [0.6, 1, 1.06])
  const discOpacity = useTransform(pull, [6, 36], [0, 1])
  const arrowRotate = useTransform(pull, [0, THRESHOLD], [0, 180])
  const contentY = useTransform(pull, (v) => v * 0.5)

  const setPhaseSafe = (p: Phase): void => {
    phaseRef.current = p
    setPhase(p)
  }

  const finishRefresh = useCallback((): void => {
    setPhaseSafe('rippling')
    window.setTimeout(() => {
      animate(pull, 0, { type: 'spring', stiffness: 320, damping: 30 })
      window.setTimeout(() => setPhaseSafe('idle'), 300)
    }, 380)
  }, [pull])

  const springBack = useCallback((): void => {
    animate(pull, 0, { type: 'spring', stiffness: 340, damping: 28 })
  }, [pull])

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (phaseRef.current === 'loading' || phaseRef.current === 'rippling') return
    const el = containerRef.current
    if (!el || el.scrollTop > 0) return
    if (!canStartPull(e.target)) return
    startYRef.current = e.clientY
    pullingRef.current = true
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (!pullingRef.current) return
    if (phaseRef.current === 'loading' || phaseRef.current === 'rippling') return
    const raw = e.clientY - startYRef.current
    if (raw <= 0) {
      if (phaseRef.current === 'pulling') {
        phaseRef.current = 'idle'
        setPhase('idle')
        springBack()
      }
      return
    }
    if (raw > START_AT) {
      suppressClickRef.current = true
      if (containerRef.current) containerRef.current.style.overflow = 'hidden'
      phaseRef.current = 'pulling'
      setPhase('pulling')
      pull.set(dampedPull(raw, RESIST))
    }
  }

  const onPointerUp = (): void => {
    if (!pullingRef.current) return
    pullingRef.current = false
    if (containerRef.current) containerRef.current.style.overflow = 'auto'
    if (pull.get() >= THRESHOLD) {
      setPhaseSafe('loading')
      animate(pull, THRESHOLD, { type: 'spring', stiffness: 380, damping: 30 })
      Promise.resolve(onRefresh())
        .catch(() => {})
        .then(() => finishRefresh())
    } else {
      setPhaseSafe('idle')
      springBack()
    }
    if (phaseRef.current === 'idle') window.setTimeout(() => { suppressClickRef.current = false }, 0)
  }

  const onTouchMoveRef = useRef<(e: TouchEvent) => void>(() => {})
  onTouchMoveRef.current = (e: TouchEvent): void => {
    if (!pullingRef.current || phaseRef.current !== 'pulling') return
    const el = containerRef.current
    if (!el) return
    const t = e.touches[0]
    if (!t) return
    const raw = t.clientY - startYRef.current
    if (shouldTakeOverGesture(el.scrollTop, raw, START_AT)) {
      e.preventDefault()
    }
  }

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const onNativeTouchMove = (e: TouchEvent): void => onTouchMoveRef.current(e)
    el.addEventListener('touchmove', onNativeTouchMove, { passive: false })
    return () => el.removeEventListener('touchmove', onNativeTouchMove)
  }, [])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const onClickCapture = (e: Event): void => {
      if (suppressClickRef.current) {
        suppressClickRef.current = false
        e.preventDefault()
        e.stopPropagation()
      }
    }
    el.addEventListener('click', onClickCapture, true)
    return () => el.removeEventListener('click', onClickCapture, true)
  }, [])

  const label =
    phase === 'loading'
      ? '正在刷新…'
      : phase === 'rippling'
        ? '刷新完成'
        : phase === 'pulling' && pull.get() >= THRESHOLD
          ? '松手刷新'
          : '下拉刷新'

  return (
    <div
      ref={containerRef}
      style={{ position: 'relative', height: '100%', minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      {/* 指示器圆盘：住进下拉出来的空白区域顶部 */}
      <motion.div
        aria-hidden
        style={{
          position: 'absolute',
          top: 10,
          left: '50%',
          marginLeft: '-34px',
          width: '68px',
          height: '68px',
          zIndex: 20,
          y: pull,
          scale: discScale,
          opacity: discOpacity,
          pointerEvents: 'none'
        }}
      >
        <div className="pbox-ptr-disc" style={{ position: 'relative', left: 0, top: 0, marginLeft: 0 }}>
          {phase === 'loading' ? (
            <M3LoadingIndicator size={40} />
          ) : (
            <motion.span style={{ rotate: arrowRotate, display: 'inline-flex', color: 'var(--primary)' }}>
              <FiArrowDown size={22} />
            </motion.span>
          )}
        </div>
        {phase === 'rippling' && <div className="pbox-ptr-ring" />}
      </motion.div>

      {/* 状态文字 */}
      <motion.div
        aria-hidden
        style={{
          position: 'absolute',
          top: 46,
          left: 'calc(50% + 42px)',
          zIndex: 20,
          y: pull,
          opacity: discOpacity,
          pointerEvents: 'none'
        }}
      >
        <span style={{ fontSize: '12px', lineHeight: '16px', color: 'var(--on-surface-variant)', whiteSpace: 'nowrap' }}>
          {label}
        </span>
      </motion.div>

      {/* 列表内容（跟随下拉 / 平滑归位） */}
      <motion.div style={{ y: contentY }}>{children}</motion.div>
    </div>
  )
}
