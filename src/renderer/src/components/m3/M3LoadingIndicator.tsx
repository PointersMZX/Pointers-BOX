// M3E 形状变形加载指示器（v2.8.0）：7 形状弹簧变形 + 双重旋转（650ms 一形状）。
// 动画模型移植自 m3e-canvas lib/shapes.ts（对齐 Android LoadingIndicatorAnimatorDelegate）。
import { useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import {
  M3LoadingAnimator,
  morphedShape,
  shapeToSvgPath
} from '../../theme/m3eShapes'

export interface M3LoadingIndicatorProps {
  size?: number
  color?: string
  /** 线宽（相对 100 单位视口的比例，默认 11） */
  stroke?: number
  style?: CSSProperties
  className?: string
  ariaLabel?: string
}

export default function M3LoadingIndicator({
  size = 48,
  color = 'var(--primary)',
  stroke = 11,
  style,
  className,
  ariaLabel = '加载中'
}: M3LoadingIndicatorProps) {
  const pathRef = useRef<SVGPathElement | null>(null)
  const svgRef = useRef<SVGSVGElement | null>(null)

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const paint = (morph: number, rotation: number): void => {
      pathRef.current?.setAttribute('d', shapeToSvgPath(morphedShape(morph), 100))
      if (svgRef.current) {
        svgRef.current.style.transform = `rotate(${rotation}deg)`
      }
    }
    if (reduced) {
      paint(0, 0)
      return
    }
    const anim = new M3LoadingAnimator()
    let raf = 0
    const loop = (ts: number): void => {
      anim.update(ts)
      paint(anim.morph, anim.rotation)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <span
      role="status"
      aria-label={ariaLabel}
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: `${size}px`,
        height: `${size}px`,
        flexShrink: 0,
        ...style
      }}
    >
      <svg
        ref={svgRef}
        viewBox="0 0 100 100"
        width={size}
        height={size}
        aria-hidden
        style={{ willChange: 'transform', transformOrigin: '50% 50%' }}
      >
        <path
          ref={pathRef}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}
