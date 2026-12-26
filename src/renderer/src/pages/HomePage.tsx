import {
  Badge,
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Skeleton,
  SimpleGrid,
  Text,
  VStack
} from '@chakra-ui/react'
import {
  FiBell,
  FiCheck,
  FiClock,
  FiColumns,
  FiDownload,
  FiExternalLink,
  FiEye,
  FiGlobe,
  FiHome,
  FiLayers,
  FiLink,
  FiList,
  FiMaximize2,
  FiRefreshCw,
  FiStar
} from 'react-icons/fi'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { animate, motion, useMotionValue } from 'framer-motion'
import type { HomeLayout, Resource, UpdateCheckResult } from '../../../shared/types'
import { backend, openClaim } from '../platform'
import EmptyState from '../components/EmptyState'
import GlassButton from '../components/GlassButton'
import GlassPullRefresh from '../components/GlassPullRefresh'
import { CardGridSkeleton } from '../components/Skeletons'
import ResourceCard from '../components/ResourceCard'
import ResourceDetailModal from '../components/ResourceDetailModal'
import { useDataStore } from '../store/dataStore'
import { useDownloadStore } from '../store/downloadStore'
import { useFavoritesStore } from '../store/favoritesStore'
import { useLinksStore } from '../store/linksStore'
import { useUiStore } from '../store/uiStore'
import { sampleUnique, sampleUniqueExcluding } from '../utils/recommend'
import { getResourceShares } from '../../../shared/validate'
import { DUR, EASE } from '../theme/motion'
import type { Page } from '../../../shared/routes'

const LAYOUTS: HomeLayout[] = ['stacked', 'compact', 'wide']

// 布局语义（v2.2.0 修正）：
// - 堆叠：卡片重叠成 deck（同规格卡片叠放，顶部偏移露出层）
// - 紧凑：响应式密集网格，随窗口宽窄自动排布 2~3 列
// - 宽展：每张占满整行，间距放宽
const LAYOUT_META: Record<
  HomeLayout,
  {
    label: string
    icon: React.ComponentType<{ size?: number }>
    columns: GridColumns
    spacing: number
  }
> = {
  stacked: {
    label: '堆叠',
    icon: FiLayers,
    columns: 1,
    spacing: 4
  },
  compact: {
    label: '紧凑',
    icon: FiColumns,
    // 响应式：窄屏 1 列、中屏 2 列、宽屏 3 列（随窗口自行调整）
    columns: { base: 1, sm: 2, xl: 3 },
    spacing: 3
  },
  wide: {
    label: '宽展',
    icon: FiMaximize2,
    columns: 1,
    spacing: 6
  }
}

// 密集布局（紧凑）的资源卡每行列数：随窗口宽窄自动 2~3 列
type GridColumns = 1 | { base: number; sm?: number; xl?: number }
function resourceGridColumns(layout: HomeLayout): GridColumns {
  if (layout === 'wide') return 1
  if (layout === 'compact') return { base: 1, sm: 2, xl: 3 }
  return 1
}

// ── M3E 卡片容器 ─────────────────────────────────────────────────
// v2.7.0 M3E：材质统一走 .pbox-glass（M3 色调面：surfaceC + 发丝边 + 海拔投影）；
// 流动光泽带/指针光斑/3D 微倾已随液态玻璃材质链退役。
// 悬停反馈 = 描边提亮 + 海拔抬升（.pbox-glass.hoverable）。
function GlassCard({
  icon,
  title,
  right,
  children,
  noPtr,
  minH
}: {
  icon?: React.ReactNode
  title?: string
  right?: React.ReactNode
  children?: React.ReactNode
  noPtr?: boolean
  minH?: string
}) {
  return (
    <Box
      data-no-ptr={noPtr ? true : undefined}
      p={5}
      minH={minH}
      className="pbox-glass"
      transition="border-color .2s ease"
      _hover={{ borderColor: 'brand.400' }}
    >
      {(title || right) && (
        <Flex align="center" justify="space-between" mb={3} gap={3}>
          <HStack spacing={2.5} flex="1" minW={0}>
            {icon}
            {title && (
              <Heading size="md" color="ptext" noOfLines={1}>
                {title}
              </Heading>
            )}
          </HStack>
          {right}
        </Flex>
      )}
      {children}
    </Box>
  )
}

function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), intervalMs)
    return () => clearInterval(t)
  }, [intervalMs])
  return now
}

// 堆叠 deck：卡片重叠堆叠，顶卡完整、下层只露出"顶部一条"（裁掉主体、仅留标题区露出边）
// 当前"顶卡"可交互；轮转 = 顶卡移到栈底。transform 驱动换位（GPU 合成）
const DECK_MIN_H = '220px' // 顶卡高度（堆叠卡统一规格）
const DECK_PEEK = 36 // 每层向下偏移 + 下层裁切高度（只露 36px 顶部一条）

function StackedDeck({ cards }: { cards: React.ReactNode[] }) {
  const [active, setActive] = useState(0)
  const n = cards.length

  // 每张卡的层位（0=最顶）：active 指向当前顶卡，其后依次为 1,2,…，尾卡回到栈底
  const posOf = (idx: number) => (idx - active + n) % n

  const layer = (idx: number) => {
    const pos = posOf(idx)
    const topCard = pos === 0
    // 顶卡：完整 220px、不透明、可交互
    // 下层：向下偏移 pos*DECK_PEEK，只裁出顶部 DECK_PEEK 高的"卡条"（标题区），
    // 主体被裁掉 → 一叠干净卡条观感，露出的就是"下一张卡的标题边"
    const y = topCard ? 0 : pos * DECK_PEEK
    const height = topCard ? undefined : DECK_PEEK
    const opacity = topCard ? 1 : Math.max(0.3, 0.75 - (pos - 1) * 0.15)
    return (
      <Box
        key={`layer-${idx}`}
        position="absolute"
        left="0"
        right="0"
        top="0"
        height={height}
        overflow={topCard ? undefined : 'hidden'}
        zIndex={n - pos}
        opacity={opacity}
        style={{
          transform: `translateY(${y}px)`,
          transition: `transform ${DUR.slow}s ${EASE.out}, opacity ${DUR.slow}s ${EASE.out}`,
          pointerEvents: topCard ? 'auto' : 'none'
        }}
      >
        {cards[idx]}
      </Box>
    )
  }

  // deck 高度 = 顶卡 220px + 露出层（min(n-1,6)*PEEK）
  const peek = Math.min(n - 1, 6) * DECK_PEEK
  const deckHeight = 220 + peek

  return (
    <Box position="relative" height={deckHeight}>
      {Array.from({ length: n }, (_, i) => i).map((i) => layer(i))}
      {/* 轮转：当前顶卡移到栈底（循环）——贴在 deck 右下角 */}
      {n > 1 && (
        <Flex
          position="absolute"
          right={4}
          bottom={4}
          zIndex={50}
          gap={2}
          align="center"
          bg="panelstrong"
          borderWidth="1px"
          borderColor="pborder"
          borderRadius="full"
          px={3}
          py={1}
          className="pbox-glass"
          _hover={{ borderColor: 'brand.400' }}
        >
          <Text fontSize="2xs" color="ptextmuted">
            {active + 1}/{n} 张
          </Text>
          <Box
            as="button"
            type="button"
            aria-label="下一张卡片"
            color="ptextmuted"
            cursor="pointer"
            bg="transparent"
            border="none"
            display="flex"
            alignItems="center"
            _hover={{ color: 'brand.400' }}
            onClick={() => setActive((a) => (a + 1) % n)}
          >
            <FiRefreshCw size={13} />
          </Box>
        </Flex>
      )}
    </Box>
  )
}

// ── 布局切换：液态玻璃分段控件（v2.6.0 玻璃滑块跟手拖动 + 预览 + 吸附）────
// 连排可点击项支持两种手势：点按直选；按住拖动时玻璃滑块跟手、经过的项实时
// 预览高亮，松手 spring 吸附最近项并触发切换（reduced-motion 直接跳变）。
function LayoutSwitcher({
  layout,
  onChange
}: {
  layout: HomeLayout
  onChange: (l: HomeLayout) => void
}) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const x = useMotionValue(0)
  const itemW = useRef(0)
  const [preview, setPreview] = useState<number | null>(null)
  const dragState = useRef<{ startX: number; baseX: number; moved: boolean } | null>(null)
  const reduced = useRef(
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )

  const measure = (): number => {
    const el = wrapRef.current
    const w = el ? el.clientWidth / LAYOUTS.length : 0
    itemW.current = w
    return w
  }

  // 外部 layout 变化（含点击后父组件回流）→ 滑块吸附到目标
  useEffect(() => {
    const w = measure()
    const target = LAYOUTS.indexOf(layout) * w
    if (reduced.current) x.set(target)
    else {
      const c = animate(x, target, { type: 'spring', stiffness: 500, damping: 38 })
      return () => c.stop()
    }
  }, [layout, x])

  const clampX = (v: number): number =>
    Math.max(0, Math.min(itemW.current * (LAYOUTS.length - 1), v))

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>): void => {
    measure()
    dragState.current = {
      startX: e.clientX,
      baseX: LAYOUTS.indexOf(layout) * itemW.current,
      moved: false
    }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>): void => {
    const st = dragState.current
    if (!st || itemW.current === 0) return
    const dx = e.clientX - st.startX
    if (Math.abs(dx) > 4) st.moved = true
    const nx = clampX(st.baseX + dx)
    x.set(nx)
    setPreview(Math.round(nx / itemW.current))
  }
  const onPointerUp = (): void => {
    const st = dragState.current
    dragState.current = null
    setPreview(null)
    if (!st || itemW.current === 0) return
    const idx = Math.max(0, Math.min(LAYOUTS.length - 1, Math.round(x.get() / itemW.current)))
    const target = LAYOUTS[idx]!
    if (st.moved && target !== layout) onChange(target)
    else {
      // 未拖动/落回原项：滑块吸回当前位置
      if (reduced.current) x.set(idx * itemW.current)
      else animate(x, idx * itemW.current, { type: 'spring', stiffness: 500, damping: 38 })
    }
  }

  return (
    <Box
      ref={wrapRef}
      position="relative"
      bg="panel"
      borderWidth="1px"
      borderColor="pborder"
      borderRadius="full"
      p={1}
      className="pbox-glass"
      role="radiogroup"
      aria-label="主页布局"
      _hover={{ borderColor: 'brand.400' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      style={{ touchAction: 'pan-y', userSelect: 'none', WebkitUserSelect: 'none' } as React.CSSProperties}
    >
      {/* 玻璃滑块：半透液色 + 内缘高光 + 发丝描边（跟手 x 位移） */}
      <motion.div
        aria-hidden
        style={{
          position: 'absolute',
          top: 2,
          bottom: 2,
          left: 0,
          width: `${100 / LAYOUTS.length}%`,
          borderRadius: 999,
          background: 'var(--pbox-nav-active, rgba(255,255,255,0.10))',
          opacity: 1,
          boxShadow:
            'inset 0 1px 0 rgba(255,255,255,0.20), inset 0 0 0 1px var(--pbox-nav-active-ring, rgba(255,255,255,0.22))',
          x
        }}
      />
      <Flex gap={0} position="relative" zIndex={1}>
        {LAYOUTS.map((l, i) => {
          const m = LAYOUT_META[l]
          const Icon = m.icon
          const active = l === layout
          // 拖动经过的项实时预览高亮（未松手不生效）
          const hot = preview === i && !active
          return (
            <Box
              as="button"
              type="button"
              role="radio"
              aria-checked={active}
              title={m.label}
              key={l}
              display="flex"
              alignItems="center"
              justifyContent="center"
              gap={1.5}
              px={3.5}
              py={1.5}
              borderRadius="full"
              color={active || hot ? 'ptext' : 'ptextmuted'}
              fontSize="xs"
              fontWeight={active || hot ? 'semibold' : 'normal'}
              cursor="pointer"
              bg="transparent"
              border="none"
              transition={`color ${DUR.fast}s ${EASE.out}`}
              onClick={() => onChange(l)}
              _focusVisible={{ outline: '2px solid', outlineColor: 'pborder' }}
            >
              <Icon size={13} />
              {m.label}
            </Box>
          )
        })}
      </Flex>
    </Box>
  )
}

// 首页（v2.2.0）：三布局 + 优先级卡片序列（时间置顶）
export default function HomePage() {
  const resources = useDataStore((s) => s.resources)
  const announcement = useDataStore((s) => s.announcement)
  const versionLogs = useDataStore((s) => s.versionLogs)
  const offline = useDataStore((s) => s.offline)
  const loaded = useDataStore((s) => s.loaded)
  const loading = useDataStore((s) => s.loading)
  const refreshData = useDataStore((s) => s.refresh)

  const config = useDownloadStore((s) => s.config)
  const loadConfig = useDownloadStore((s) => s.loadConfig)
  const layout: HomeLayout = config?.homeLayout ?? 'compact'
  const saveConfig = useDownloadStore((s) => s.saveConfig)
  const meta = LAYOUT_META[layout]

  const links = useLinksStore((s) => s.links)
  const loadLinks = useLinksStore((s) => s.load)

  const [picks, setPicks] = useState<Resource[]>([])
  const [selected, setSelected] = useState<Resource | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [favDetail, setFavDetail] = useState<Resource | null>(null)
  const shownIds = useRef<Set<string | number>>(new Set())

  const favIds = useFavoritesStore((s) => s.ids)
  const favResources = useMemo(
    () => resources.filter((r) => favIds.has(String(r.id))),
    [resources, favIds]
  )

  // 更新检查卡片
  const [checking, setChecking] = useState(false)
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null)

  // 随机推荐：紧凑=4 张（密集排），其他=2 张（减少占面积）
  const picksCountFor = (l: HomeLayout) => (l === 'compact' ? 4 : 2)

  // 数据首次到达（或资源变化令当前推荐失效）时抽取推荐（v2.3.2：
  // 服务端删换资源后旧推荐对象会失引用 → 检测到失效自动重抽；资源清空则清空推荐）
  useEffect(() => {
    setPicks((prev) => {
      if (resources.length === 0) {
        shownIds.current = new Set()
        return []
      }
      if (prev.length > 0) {
        const ids = new Set(resources.map((r) => r.id))
        if (!prev.some((p) => !ids.has(p.id))) return prev
      }
      const next = sampleUnique(resources, picksCountFor(layout))
      shownIds.current = new Set(next.map((r) => r.id))
      return next
    })
  }, [resources, layout])

  useEffect(() => {
    void loadConfig()
  }, [loadConfig])
  useEffect(() => {
    void loadLinks()
  }, [loadLinks])

  const reshuffle = (): void => {
    const next = sampleUniqueExcluding(resources, picksCountFor(layout), shownIds.current)
    if (next.length === 0) return
    shownIds.current = new Set(next.map((r) => r.id))
    setPicks(next)
  }

  // v2.3.2：下拉刷新 = 全量重载远端数据（公告/版本日志/资源库，强刷带缓存击穿）
  // + 基于最新数据重新随机一轮推荐（「换一批」仍沿用排除已展示的旧语义）
  const onPullRefresh = async (): Promise<void> => {
    await refreshData(true)
    const latest = useDataStore.getState().resources
    const next = sampleUnique(latest, picksCountFor(layout))
    shownIds.current = new Set(next.map((r) => r.id))
    setPicks(next)
  }

  const runCheckUpdate = async (): Promise<void> => {
    setChecking(true)
    try {
    setUpdateResult(await backend.checkUpdate())
    } finally {
      setChecking(false)
    }
  }

  const now = useNow()
  const dateStr = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(
    now.getDate()
  ).padStart(2, '0')}`
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  const weekday = '日一二三四五六'[now.getDay()]

  const setPage = useUiStore((s) => s.setPage)
  const platform = useUiStore((s) => s.platform)
  // v2.6.0：宿主操作系统（更新渠道展示平台化；Android 后端恒 'android'）
  const osPlatform = backend.platform
  const goToVersionLogs = useUiStore((s) => s.goToVersionLogs)

  if (!loaded && loading) {
    return (
      <Box p={6}>
        <Skeleton height="24px" width="120px" mb={4} />
        <CardGridSkeleton />
      </Box>
    )
  }

  // ── 区块构建（按优先级，时间置顶）─────────────────────────
  // 整宽卡：通栏设计的区块
  const fullCards: React.ReactNode[] = []
  // 半宽/网格卡：可并排的信息卡
  const halfCards: React.ReactNode[] = []

  // 1. 今日日期及时间（置顶；v2.5.0：重点卡 3D 微倾——跟随指针 ±2.4°）
  halfCards.push(
    <GlassCard
      minH={DECK_MIN_H}
      key="date"
      icon={<FiClock color="var(--pbox-accent)" />}
      title="今日"
     
      right={
        <Text fontSize="xs" color="ptextmuted">
          {weekday}
        </Text>
      }
    >
      <HStack spacing={4}>
        <Text fontSize="lg" color="ptext" fontWeight="bold" letterSpacing={1}>
          {dateStr}
        </Text>
        <Text fontSize="lg" color="var(--pbox-accent)" fontWeight="bold">
          {timeStr}
        </Text>
      </HStack>
    </GlassCard>
  )

  // 2. 随机资源推荐
  // 堆叠模式（v2.3.0 补回）：推荐作为 deck 内一张干净卡片（紧凑双行 + 卡内换一批），
  // 避免标题+网格卡混入 deck；紧凑/宽展模式：推荐区作为整宽卡渲染
  const picksBlock =
    picks.length > 0 ? (
      <Box key="picks">
        <Heading size="sm" color="ptext" mb={3}>
          今日推荐
          <Text as="span" fontSize="xs" color="ptextmuted" fontWeight="normal" ml={3}>
            {picks.length} 张
          </Text>
        </Heading>
        <SimpleGrid columns={resourceGridColumns(layout)} spacing={meta.spacing}>
          {picks.map((r) => (
            <ResourceCard
              key={String(r.id)}
              resource={r}
              minH={layout === 'stacked' ? undefined : '170px'}
              onOpen={(res) => {
                setSelected(res)
                setDetailOpen(true)
              }}
            />
          ))}
        </SimpleGrid>
      </Box>
    ) : resources.length > 0 ? (
      <GlassCard key="picks-empty" minH={DECK_MIN_H}>
        <Text fontSize="sm" color="ptextmuted">
          推荐抽取中，点右上角「换一批」试试
        </Text>
      </GlassCard>
    ) : null

  // 堆叠 deck 专用推荐卡：双行紧凑（名称/简介 + 分享项数 + 详情），点击行开详情弹窗
  const stackedPicksCard =
    picks.length > 0 ? (
      <GlassCard
        key="picks"
        minH={DECK_MIN_H}
        icon={<FiStar color="var(--pbox-accent)" />}
        title="今日推荐"
        right={
          <HStack spacing={2}>
            <Text fontSize="xs" color="ptextmuted">
              {picks.length} 张
            </Text>
            <GlassButton size="sm" variant="ghost" ariaLabel="换一批推荐" onClick={reshuffle}>
              换一批
            </GlassButton>
          </HStack>
        }
      >
        <VStack align="stretch" spacing={2}>
          {picks.map((r) => (
            <Flex
              key={String(r.id)}
              align="center"
              gap={3}
              as="button"
              type="button"
              bg="transparent"
              border="none"
              cursor="pointer"
              rounded="md"
              px={2}
              py={1.5}
              _hover={{ bg: 'hoverbg' }}
              onClick={() => {
                setSelected(r)
                setDetailOpen(true)
              }}
            >
              <Box flex="1" minW={0}>
                <Text fontSize="sm" fontWeight="semibold" noOfLines={1} color="ptext">
                  {r.name}
                </Text>
                <Text fontSize="xs" color="ptextmuted" noOfLines={1}>
                  {r.introduction || r.category}
                </Text>
              </Box>
              <Badge
                colorScheme="gray"
                variant="subtle"
                borderRadius="full"
                fontSize="2xs"
                flexShrink={0}
              >
                {getResourceShares(r).length} 项
              </Badge>
              <FiEye size={14} color="ptextmuted" aria-hidden />
            </Flex>
          ))}
        </VStack>
      </GlassCard>
    ) : null

  if (layout === 'stacked') {
    // 堆叠：deck 放紧凑推荐卡（有推荐→推荐卡；无推荐但有资源→抽取中占位卡）
    if (stackedPicksCard) fullCards.push(stackedPicksCard)
    else if (resources.length > 0) {
      fullCards.push(
        <GlassCard key="picks-empty" minH={DECK_MIN_H}>
          <Text fontSize="sm" color="ptextmuted">
            推荐抽取中，点「换一批」试试
          </Text>
        </GlassCard>
      )
    }
  } else if (picksBlock) {
    fullCards.push(picksBlock)
  }

  // 3. 公告（不必整行：半宽卡，可与他卡并排）
  if (announcement) {
    halfCards.push(
      <GlassCard
        minH={DECK_MIN_H}
        key="announcement"
        icon={<FiBell color="var(--pbox-accent)" />}
        title="公告"
       
        right={
          <Text fontSize="xs" color="ptextmuted" noOfLines={1}>
            {announcement.date}
          </Text>
        }
      >
        <Text fontSize="sm" color="ptextmuted" whiteSpace="pre-wrap">
          {announcement.content}
        </Text>
      </GlassCard>
    )
  }

  // 4. 我的资源链接
  if (links.length > 0) {
    halfCards.push(
      <GlassCard
        minH={DECK_MIN_H}
        key="links"
        icon={<FiLink color="var(--pbox-accent)" />}
        title="我的资源链接"
       
        right={
          <HStack spacing={2}>
            <Text fontSize="xs" color="ptextmuted">
              {links.length} 条
            </Text>
            <GlassButton size="sm" variant="ghost" ariaLabel="管理链接" onClick={() => setPage('links')}>
              管理
            </GlassButton>
          </HStack>
        }
      >
        <VStack align="stretch" spacing={1.5}>
          {links.slice(0, 3).map((l) => (
            <Flex
              key={l.id}
              align="center"
              justify="space-between"
              gap={3}
              as="button"
              fontSize="sm"
              color="ptext"
              bg="transparent"
              _hover={{ bg: 'hoverbg' }}
              px={2}
              py={1}
              rounded="md"
              onClick={(e) => {
                e.stopPropagation()
                void openClaim(l.url)
              }}
            >
              <Text noOfLines={1} flex="1">
                {l.name}
              </Text>
              <Text fontSize="2xs" color="ptextmuted" noOfLines={1} maxW="40%">
                {l.url}
              </Text>
            </Flex>
          ))}
          {links.length > 3 && (
            <Text fontSize="xs" color="ptextmuted">
              等 {links.length} 条，点「管理」查看全部
            </Text>
          )}
        </VStack>
      </GlassCard>
    )
  }

  // 5. 版本更新日志（首页只显示最近 2 条摘要；完整日志在设置页「版本日志」节，v2.3.2）
  if (versionLogs.length > 0) {
    halfCards.push(
      <GlassCard
        minH={DECK_MIN_H}
        key="versionlogs"
        icon={<FiList color="var(--pbox-accent)" />}
        title="版本日志"
        right={
          <HStack spacing={2}>
            <Text fontSize="xs" color="ptextmuted">
              最近 {Math.min(versionLogs.length, 2)} 条
            </Text>
            <GlassButton
              size="sm"
              variant="ghost"
              ariaLabel="查看全部版本日志"
              onClick={() => goToVersionLogs()}
            >
              全部
            </GlassButton>
          </HStack>
        }
      >
        <VStack align="stretch" spacing={2}>
          {versionLogs.slice(0, 2).map((v) => (
            <Flex key={v.version} align="flex-start" gap={2}>
              <Badge colorScheme="brand" variant="subtle" borderRadius="full" flexShrink={0}>
                {v.version}
              </Badge>
              <Text fontSize="sm" color="ptextmuted" whiteSpace="pre-wrap" noOfLines={4}>
                {v.log}
              </Text>
            </Flex>
          ))}
        </VStack>
      </GlassCard>
    )
  }

  // 6. 我的收藏横滑条（整宽）
  if (favResources.length > 0) {
    fullCards.push(
      <GlassCard
        minH={DECK_MIN_H}
        key="favorites"
        icon={<FiStar color="var(--pbox-accent)" />}
        title="我的收藏"
       
        right={
          <Text fontSize="xs" color="ptextmuted">
            {favResources.length} 个
          </Text>
        }
      >
        <Flex gap={3} overflowX="auto" sx={{ scrollbarWidth: 'none' }}>
          {favResources.slice(0, 8).map((r) => (
            <Box
              key={String(r.id)}
              flexShrink={0}
              w="190px"
              borderRadius="md"
              p={3}
              cursor="pointer"
              className="pbox-glass"
              transition="border-color .2s ease"
              _hover={{ borderColor: 'brand.400' }}
              onClick={() => setFavDetail(r)}
            >
              <Text fontWeight="semibold" noOfLines={1} color="ptext" mb={1}>
                {r.name}
              </Text>
              <Text fontSize="xs" color="ptextmuted" noOfLines={2}>
                {r.introduction || r.category}
              </Text>
            </Box>
          ))}
        </Flex>
      </GlassCard>
    )
  }

  // 7. 快捷功能入口（v2.5.0：Android 恢复下载管理，入口重新全量展示）
  const quickAll: { label: string; page: Page; Icon: React.ComponentType<{ size?: number }> }[] = [
    { label: '资源库', page: 'library', Icon: FiGlobe },
    { label: '链接', page: 'links', Icon: FiLink },
    { label: '浏览器', page: 'browser', Icon: FiExternalLink },
    { label: '下载', page: 'downloads', Icon: FiDownload }
  ]
  const quickEntries = quickAll
  halfCards.push(
    <GlassCard minH={DECK_MIN_H} key="quick" icon={<FiExternalLink color="var(--pbox-accent)" />} title="快捷入口">
      <Flex gap={3} flexWrap="wrap">
        {quickEntries.map((q) => (
          <GlassButton
            key={q.page}
            size="sm"
            variant="ghost"
            ariaLabel={q.label}
            onClick={() => setPage(q.page)}
          >
            <q.Icon /> {q.label}
          </GlassButton>
        ))}
      </Flex>
    </GlassCard>
  )

  // 8. 网络 / 更新渠道状态
  halfCards.push(
    <GlassCard
      minH={DECK_MIN_H}
      key="status"
      icon={<FiGlobe color={offline ? 'orange.300' : 'var(--pbox-accent)'} />}
      title="数据状态"
     
      right={
        <Badge
          colorScheme={offline ? 'orange' : 'green'}
          variant="subtle"
          borderRadius="full"
          fontSize="2xs"
        >
          {offline ? '离线' : '在线'}
        </Badge>
      }
    >
      <Text fontSize="sm" color="ptextmuted">
        更新渠道：
        <Text as="span" color="ptext">
          {osPlatform !== 'win32' ? 'GitHub' : '全球官方（GitHub）'}
        </Text>
        {offline && '（远程暂不可达，展示本地缓存）'}
      </Text>
    </GlassCard>
  )

  // 9. 更新检查
  halfCards.push(
    <GlassCard minH={DECK_MIN_H} key="update" icon={<FiDownload color="var(--pbox-accent)" />} title="检查更新">
      <Flex align="center" justify="space-between" gap={3} wrap="wrap">
        <Text fontSize="sm" color="ptextmuted">
          {updateResult
            ? updateResult.hasUpdate
              ? `发现新版本 v${updateResult.latest}`
              : '已是最新版本'
            : '点右侧按钮检查是否有新版本'}
        </Text>
        <Button
          size="sm"
          variant="outline"
          leftIcon={<FiCheck />}
          isLoading={checking}
          borderColor="pborder"
          color="ptext"
          _hover={{ bg: 'hoverbg' }}
          onClick={() => void runCheckUpdate()}
        >
          检查
        </Button>
      </Flex>
    </GlassCard>
  )

  // 堆叠 deck 用：所有卡（整宽 + 半宽）按序排，重叠
  const allCards = [...fullCards, ...halfCards]

  return (
    <GlassPullRefresh onRefresh={onPullRefresh}>
      <Box p={6}>
        {/* 标题栏 + 布局切换（玻璃分段控件）——手机宽度下标题不压缩、切换器与按钮各占一行 */}
        <Flex align="center" justify="space-between" mb={4} gap={3} flexWrap="wrap">
          <HStack spacing={3} flex="1" minW={0} flexWrap="wrap">
            <Heading size="md" color="ptext" flexShrink={0} whiteSpace="nowrap">
              主页
            </Heading>
            <Box flexShrink={0}>
              <LayoutSwitcher layout={layout} onChange={(l) => void saveConfig({ homeLayout: l })} />
            </Box>
          </HStack>
          <Button
            size="sm"
            leftIcon={<FiRefreshCw />}
            variant="outline"
            onClick={reshuffle}
            isDisabled={resources.length === 0}
            borderColor="pborder"
            color="ptext"
            _hover={{ bg: 'hoverbg' }}
          >
            换一批
          </Button>
        </Flex>

        {/* 堆叠：deck 重叠卡 */}
        {layout === 'stacked' ? (
          <StackedDeck cards={allCards} />
        ) : (
          // 紧凑（响应式 2~3 列）/ 宽展（单列通栏放宽）
          <SimpleGrid columns={meta.columns} spacing={meta.spacing} width="full">
            {layout === 'compact' ? (
              <>
                {/* 整宽卡跨全列 */}
                {fullCards.map((c) => (
                  <Box key={(c as React.ReactElement).key} gridColumn="1 / -1">
                    {c}
                  </Box>
                ))}
                {halfCards.map((c) => c)}
              </>
            ) : (
              [...fullCards, ...halfCards].map((c) => c)
            )}
          </SimpleGrid>
        )}

        {/* 无资源且离线时的空态 */}
        {picks.length === 0 && resources.length === 0 && (
          <EmptyState
            icon={<FiHome />}
            title="暂无推荐资源"
            description="平台还没有发布资源，或当前处于离线模式"
            action={
              <Button size="sm" variant="outline" onClick={() => void refreshData(true)}>
                重新加载
              </Button>
            }
          />
        )}

        <ResourceDetailModal
          resource={selected}
          isOpen={detailOpen}
          onClose={() => setDetailOpen(false)}
        />
        <ResourceDetailModal
          resource={favDetail}
          isOpen={favDetail !== null}
          onClose={() => setFavDetail(null)}
        />
      </Box>
    </GlassPullRefresh>
  )
}
