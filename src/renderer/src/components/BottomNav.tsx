import { Box, Flex, Text } from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { FiBookOpen, FiDownload, FiGlobe, FiHome, FiLink, FiSettings } from 'react-icons/fi'
import type { IconType } from 'react-icons'
import type { Page } from '../../../shared/routes'
import { visiblePages } from '../../../shared/platformPages'
import { useUiStore } from '../store/uiStore'

const NAV_ITEMS: Record<Page, { label: string; icon: IconType }> = {
  home: { label: '首页', icon: FiHome },
  library: { label: '资源', icon: FiBookOpen },
  links: { label: '链接', icon: FiLink },
  browser: { label: '浏览器', icon: FiGlobe },
  downloads: { label: '下载', icon: FiDownload },
  settings: { label: '设置', icon: FiSettings }
}

/** 指示件尺寸（M3E navigation bar：图标后的胶囊） */
const IND_W = 32
const IND_H = 30

/**
 * 手机端底部导航（v2.0.0；v2.7.0 按甘露影视的 M3E 导航栏重做）：
 * - 悬浮胶囊底栏（左右留边、圆角 full、surfaceC + outlineVariant + elev-2），不是通栏横条
 * - 跟手指示件：按住左右拖动，松手吸附最近项并切页；点按仍是原生 click
 * - touch-action: none 防止浏览器把底栏横滑接管成页面横滚（否则「能划但卡住」）
 */
export default function BottomNav() {
  const page = useUiStore((s) => s.page)
  const platform = useUiStore((s) => s.platform)
  const setPage = useUiStore((s) => s.setPage)
  const pages = useMemo(() => visiblePages(platform), [platform])

  const navRef = useRef<HTMLElement | null>(null)
  const itemRefs = useRef<Record<string, HTMLElement | null>>({})
  const [indX, setIndX] = useState(0)
  const [dragX, setDragX] = useState(0)
  const [dragging, setDragging] = useState(false)
  const suppressClick = useRef(false)
  const drag = useRef({ startX: 0, baseX: 0, moved: false })

  /** 当前页对应项的指示件左偏移（相对底栏左缘） */
  const leftFor = useCallback((target: Page): number => {
    const nav = navRef.current
    const el = itemRefs.current[target]
    if (!nav || !el) return 0
    const n = nav.getBoundingClientRect()
    const r = el.getBoundingClientRect()
    return r.left - n.left + r.width / 2 - IND_W / 2
  }, [])

  // 布局/字体/宽度变化都重算指示件位置
  useLayoutEffect(() => {
    const sync = (): void => setIndX(leftFor(page))
    sync()
    const ro = new ResizeObserver(sync)
    if (navRef.current) ro.observe(navRef.current)
    window.addEventListener('resize', sync)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', sync)
    }
  }, [page, platform, leftFor])

  // 拖动跟手：按下记起点 → window 级 move 跟移（钳制在栏内）→ 松手吸附最近项并切页
  useEffect(() => {
    const onMove = (e: PointerEvent): void => {
      if (!dragging) return
      // 鼠标松开后仍可能收到 move（buttons=0）；触屏 pointermove 的 buttons 不可靠，不据此拦截
      if (e.pointerType === 'mouse' && e.buttons === 0) return
      const dx = e.clientX - drag.current.startX
      if (Math.abs(dx) > 8) drag.current.moved = true
      if (!drag.current.moved) return
      const nav = navRef.current
      const max = (nav?.clientWidth ?? 0) - IND_W - 4
      setDragX(Math.max(4, Math.min(max, drag.current.baseX + dx)))
    }
    const onUp = (e: PointerEvent): void => {
      if (!dragging) return
      setDragging(false)
      if (!drag.current.moved) return
      // 拖拽松手后浏览器还会在按下处的按钮上派发合成 click，必须拦掉
      suppressClick.current = true
      window.setTimeout(() => {
        suppressClick.current = false
      }, 400)
      const nav = navRef.current
      if (!nav) return
      const n = nav.getBoundingClientRect()
      const px = e.clientX - n.left
      let best = Number.POSITIVE_INFINITY
      let bestPage: Page | null = null
      for (const p of pages) {
        const el = itemRefs.current[p]
        if (!el) continue
        const r = el.getBoundingClientRect()
        const d = Math.abs(px - (r.left - n.left + r.width / 2))
        if (d < best) {
          best = d
          bestPage = p
        }
      }
      if (bestPage && bestPage !== page) setPage(bestPage)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }, [dragging, page, pages, setPage])

  const onPointerDown = (e: React.PointerEvent): void => {
    drag.current = { startX: e.clientX, baseX: indX, moved: false }
    setDragX(indX)
    setDragging(true)
  }

  return (
    <Box
      as="nav"
      id="pbox-bottomnav"
      ref={navRef as React.Ref<HTMLDivElement>}
      position="fixed"
      bottom="10px"
      left="14px"
      right="14px"
      zIndex={1200}
      borderRadius="full"
      bg="var(--surface-c)"
      borderWidth="1px"
      borderColor="var(--outline-variant)"
      boxShadow="var(--elev-2)"
      pb="env(safe-area-inset-bottom)"
      style={{ touchAction: 'none' }}
      role="navigation"
      aria-label="底部导航"
      onPointerDown={onPointerDown}
    >
      {/* 跟手指示件（M3E：secondaryContainer 胶囊，图标压在它上面） */}
      <motion.div
        aria-hidden
        style={{
          position: 'absolute',
          top: 6,
          left: 0,
          width: IND_W,
          height: IND_H,
          borderRadius: 999,
          background: 'var(--secondary-container)',
          pointerEvents: 'none',
          zIndex: 0
        }}
        animate={{ x: dragging ? dragX : indX }}
        transition={dragging ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 36 }}
      />
      <Flex justify="space-around" align="stretch" maxW="640px" mx="auto" pt="6px" pb="6px">
        {pages.map((p) => {
          const item = NAV_ITEMS[p]
          const active = page === p
          return (
            <Flex
              key={p}
              as="button"
              ref={(el: HTMLElement | null) => {
                itemRefs.current[p] = el
              }}
              flex="1"
              direction="column"
              align="center"
              gap="3px"
              py="6px"
              px="4px"
              minH="44px"
              position="relative"
              zIndex={1}
              bg="transparent"
              border="none"
              color={active ? 'var(--on-secondary-container)' : 'var(--nav-idle)'}
              transition="color .25s var(--ease-spring)"
              onClick={() => {
                if (suppressClick.current) return
                setPage(p)
              }}
              _active={{ color: 'var(--on-secondary-container)' }}
              aria-current={active ? 'page' : undefined}
            >
              <motion.span
                whileTap={{ scale: 0.85 }}
                transition={{ type: 'spring', stiffness: 600, damping: 26 }}
              >
                <Box as={item.icon} size={20} />
              </motion.span>
              <Text fontSize="10px" fontWeight={active ? 'semibold' : 'normal'} lineHeight="1.2">
                {item.label}
              </Text>
            </Flex>
          )
        })}
      </Flex>
    </Box>
  )
}
