// 首页（v2.8.0 M3E 重写）：M3 顶栏 + 三布局（堆叠 deck / 紧凑网格 / 宽展单列）+
// 优先级卡片序列：今日 hero（primaryContainer）→ 快捷入口 → 今日推荐 → 公告 →
// 我的资源链接 → 版本日志 → 我的收藏 → 数据状态 / 检查更新。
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
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { HomeLayout, Resource, UpdateCheckResult } from '../../../shared/types'
import { backend, openClaim } from '../platform'
import EmptyState from '../components/EmptyState'
import GlassPullRefresh from '../components/GlassPullRefresh'
import { CardGridSkeleton } from '../components/Skeletons'
import ResourceCard from '../components/ResourceCard'
import ResourceDetailModal from '../components/ResourceDetailModal'
import M3Button from '../components/m3/M3Button'
import M3Card from '../components/m3/M3Card'
import M3Segmented from '../components/m3/M3Segmented'
import M3TopBar from '../components/m3/M3TopBar'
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

const LAYOUT_META: Record<HomeLayout, { label: string; icon: ReactNode }> = {
  stacked: { label: '堆叠', icon: <FiLayers size={13} /> },
  compact: { label: '紧凑', icon: <FiColumns size={13} /> },
  wide: { label: '宽展', icon: <FiMaximize2 size={13} /> }
}

// 紧凑网格列数（随窗口宽窄自动 1~3 列）
const COMPACT_GRID: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))',
  gap: '12px',
  alignItems: 'start'
}

// ── M3E 区块卡 ─────────────────────────────────────────────────
function SectionCard({
  icon,
  title,
  right,
  children,
  noPtr,
  minH,
  variant = 'elevated',
  style
}: {
  icon?: ReactNode
  title?: string
  right?: ReactNode
  children?: ReactNode
  noPtr?: boolean
  minH?: string
  variant?: 'elevated' | 'filled' | 'outlined'
  style?: React.CSSProperties
}) {
  return (
    <M3Card variant={variant} padding="20px" minH={minH} dataNoPtr={noPtr} style={style}>
      {(title || right) && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
            {icon}
            {title && (
              <span
                style={{
                  fontSize: '16px',
                  lineHeight: '24px',
                  fontWeight: 600,
                  color: 'var(--on-surface)',
                  whiteSpace: 'normal',
                  wordBreak: 'break-word'
                }}
              >
                {title}
              </span>
            )}
          </div>
          {right}
        </div>
      )}
      {children}
    </M3Card>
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

// 堆叠 deck：卡片重叠堆叠，顶卡完整、下层只露出顶部一条（DECK_PEEK 高），当前顶卡可交互
const DECK_MIN_H = '220px'
const DECK_PEEK = 36

function StackedDeck({ cards }: { cards: ReactNode[] }) {
  const [active, setActive] = useState(0)
  const n = cards.length
  const posOf = (idx: number) => (idx - active + n) % n

  const layer = (idx: number) => {
    const pos = posOf(idx)
    const topCard = pos === 0
    const y = topCard ? 0 : pos * DECK_PEEK
    const height = topCard ? undefined : DECK_PEEK
    const opacity = topCard ? 1 : Math.max(0.3, 0.75 - (pos - 1) * 0.15)
    return (
      <div
        key={`layer-${idx}`}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 0,
          height,
          overflow: topCard ? undefined : 'hidden',
          zIndex: n - pos,
          opacity,
          transform: `translateY(${y}px)`,
          transition: `transform ${DUR.slow}s ${EASE.out}, opacity ${DUR.slow}s ${EASE.out}`,
          pointerEvents: topCard ? 'auto' : 'none'
        }}
      >
        {cards[idx]}
      </div>
    )
  }

  const peek = Math.min(n - 1, 6) * DECK_PEEK
  const deckHeight = 220 + peek

  return (
    <div style={{ position: 'relative', height: deckHeight }}>
      {Array.from({ length: n }, (_, i) => i).map((i) => layer(i))}
      {n > 1 && (
        <div
          style={{
            position: 'absolute',
            right: 12,
            bottom: 12,
            zIndex: 50,
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '2px 6px 2px 12px',
            borderRadius: '999px',
            background: 'var(--surface-container-high)',
            boxShadow: 'var(--elev-2)'
          }}
        >
          <span style={{ fontSize: '11px', color: 'var(--on-surface-variant)' }}>
            {active + 1}/{n} 张
          </span>
          <M3Button
            size="xs"
            variant="text"
            ariaLabel="下一张卡片"
            onClick={() => setActive((a) => (a + 1) % n)}
            leading={<FiRefreshCw size={13} />}
          >
            下一张
          </M3Button>
        </div>
      )}
    </div>
  )
}

// 首页（v2.8.0）：三布局 + 优先级卡片序列（时间置顶）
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

  const links = useLinksStore((s) => s.links)
  const loadLinks = useLinksStore((s) => s.load)

  const [picks, setPicks] = useState<Resource[]>([])
  const [selected, setSelected] = useState<Resource | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [favDetail, setFavDetail] = useState<Resource | null>(null)
  const shownIds = useRef<Set<string | number>>(new Set())

  const favIds = useFavoritesStore((s) => s.ids)
  const favResources = resources.filter((r) => favIds.has(String(r.id)))

  // 更新检查卡片
  const [checking, setChecking] = useState(false)
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null)

  // 随机推荐：紧凑=4 张，其他=2 张
  const picksCountFor = (l: HomeLayout) => (l === 'compact' ? 4 : 2)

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
  const osPlatform = backend.platform
  const goToVersionLogs = useUiStore((s) => s.goToVersionLogs)

  if (!loaded && loading) {
    return (
      <div style={{ padding: '8px 24px 24px' }}>
        <div style={{ height: '24px', width: '120px', marginBottom: '16px', borderRadius: '8px', background: 'var(--surface-container-high)' }} />
        <CardGridSkeleton />
      </div>
    )
  }

  // ── 区块构建（按优先级，时间置顶）─────────────────────────
  const fullCards: ReactNode[] = []
  const halfCards: ReactNode[] = []

  // 1. 今日 hero（primaryContainer 强调卡，置顶）
  halfCards.push(
    <M3Card
      key="date"
      padding="20px 22px"
      minH={DECK_MIN_H}
      style={{
        background: 'var(--primary-container)',
        color: 'var(--on-primary-container)',
        boxShadow: 'none',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: '12px'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 600 }}>
          <FiClock size={16} />
          今日
        </span>
        <span
          style={{
            padding: '0 10px',
            height: '24px',
            lineHeight: '24px',
            borderRadius: '999px',
            background: 'var(--primary)',
            color: 'var(--on-primary)',
            fontSize: '12px',
            fontWeight: 600
          }}
        >
          星期{weekday}
        </span>
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '16px', flexWrap: 'wrap' }}>
        <span style={{ fontSize: '30px', lineHeight: '36px', fontWeight: 700, letterSpacing: '0.02em' }}>{dateStr}</span>
        <span style={{ fontSize: '22px', lineHeight: '28px', fontWeight: 600, opacity: 0.85 }}>{timeStr}</span>
      </div>
    </M3Card>
  )

  // 2. 随机资源推荐
  const picksBlock =
    picks.length > 0 ? (
      <div key="picks">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
          <span style={{ fontSize: '16px', fontWeight: 600, color: 'var(--on-surface)' }}>
            今日推荐
            <span style={{ fontSize: '12px', fontWeight: 400, color: 'var(--on-surface-variant)', marginLeft: '10px' }}>
              {picks.length} 张
            </span>
          </span>
        </div>
        <div style={COMPACT_GRID}>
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
        </div>
      </div>
    ) : resources.length > 0 ? (
      <SectionCard key="picks-empty" minH={DECK_MIN_H}>
        <span style={{ fontSize: '13px', color: 'var(--on-surface-variant)' }}>
          推荐抽取中，点右上角「换一批」试试
        </span>
      </SectionCard>
    ) : null

  // 堆叠 deck 专用推荐卡（紧凑列表）
  const stackedPicksCard =
    picks.length > 0 ? (
      <SectionCard
        key="picks"
        minH={DECK_MIN_H}
        icon={<FiStar size={18} color="var(--primary)" />}
        title="今日推荐"
        right={
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>{picks.length} 张</span>
            <M3Button size="xs" variant="tonal" ariaLabel="换一批推荐" onClick={reshuffle}>
              换一批
            </M3Button>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {picks.map((r) => (
            <button
              key={String(r.id)}
              type="button"
              onClick={() => {
                setSelected(r)
                setDetailOpen(true)
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                borderRadius: 'var(--shape-sm)',
                padding: '6px 8px',
                textAlign: 'left'
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--on-surface)', whiteSpace: 'normal', wordBreak: 'break-word' }}>
                  {r.name}
                </div>
                <div style={{ fontSize: '12px', lineHeight: '18px', color: 'var(--on-surface-variant)', whiteSpace: 'normal', wordBreak: 'break-word' }}>
                  {r.introduction || r.category}
                </div>
              </div>
              <span
                style={{
                  flexShrink: 0,
                  padding: '0 8px',
                  height: '22px',
                  lineHeight: '22px',
                  borderRadius: '999px',
                  background: 'var(--secondary-container)',
                  color: 'var(--on-secondary-container)',
                  fontSize: '11px',
                  fontWeight: 600
                }}
              >
                {getResourceShares(r).length} 项
              </span>
              <FiEye size={14} color="var(--on-surface-variant)" aria-hidden />
            </button>
          ))}
        </div>
      </SectionCard>
    ) : null

  if (layout === 'stacked') {
    if (stackedPicksCard) fullCards.push(stackedPicksCard)
    else if (resources.length > 0) {
      fullCards.push(
        <SectionCard key="picks-empty" minH={DECK_MIN_H}>
          <span style={{ fontSize: '13px', color: 'var(--on-surface-variant)' }}>推荐抽取中，点「换一批」试试</span>
        </SectionCard>
      )
    }
  } else if (picksBlock) {
    fullCards.push(picksBlock)
  }

  // 3. 公告
  if (announcement) {
    halfCards.push(
      <SectionCard
        minH={DECK_MIN_H}
        key="announcement"
        icon={<FiBell size={18} color="var(--primary)" />}
        title="公告"
        right={<span style={{ fontSize: '12px', color: 'var(--on-surface-variant)', whiteSpace: 'nowrap' }}>{announcement.date}</span>}
      >
        <span style={{ fontSize: '13px', lineHeight: '20px', color: 'var(--on-surface-variant)', whiteSpace: 'pre-wrap' }}>
          {announcement.content}
        </span>
      </SectionCard>
    )
  }

  // 4. 我的资源链接
  if (links.length > 0) {
    halfCards.push(
      <SectionCard
        minH={DECK_MIN_H}
        key="links"
        icon={<FiLink size={18} color="var(--primary)" />}
        title="我的资源链接"
        right={
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>{links.length} 条</span>
            <M3Button size="xs" variant="text" ariaLabel="管理链接" onClick={() => setPage('links')}>
              管理
            </M3Button>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          {links.slice(0, 3).map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                void openClaim(l.url)
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                padding: '6px 8px',
                borderRadius: 'var(--shape-sm)',
                color: 'var(--on-surface)',
                fontSize: '13px',
                textAlign: 'left'
              }}
            >
              <span style={{ flex: 1, minWidth: 0, whiteSpace: 'normal', wordBreak: 'break-word' }}>{l.name}</span>
              <span style={{ fontSize: '11px', lineHeight: '16px', color: 'var(--on-surface-variant)', maxWidth: '45%', textAlign: 'right', whiteSpace: 'normal', wordBreak: 'break-all' }}>
                {l.url}
              </span>
            </button>
          ))}
          {links.length > 3 && (
            <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)', paddingLeft: '8px' }}>
              等 {links.length} 条，点「管理」查看全部
            </span>
          )}
        </div>
      </SectionCard>
    )
  }

  // 5. 版本更新日志
  if (versionLogs.length > 0) {
    halfCards.push(
      <SectionCard
        minH={DECK_MIN_H}
        key="versionlogs"
        icon={<FiList size={18} color="var(--primary)" />}
        title="版本日志"
        right={
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>
              最近 {Math.min(versionLogs.length, 2)} 条
            </span>
            <M3Button size="xs" variant="text" ariaLabel="查看全部版本日志" onClick={() => goToVersionLogs()}>
              全部
            </M3Button>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {versionLogs.slice(0, 2).map((v) => (
            <div key={v.version} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
              <span
                style={{
                  flexShrink: 0,
                  padding: '0 10px',
                  height: '24px',
                  lineHeight: '24px',
                  borderRadius: '999px',
                  background: 'var(--primary-container)',
                  color: 'var(--on-primary-container)',
                  fontSize: '12px',
                  fontWeight: 600
                }}
              >
                {v.version}
              </span>
              <span
                style={{
                  fontSize: '13px',
                  lineHeight: '20px',
                  color: 'var(--on-surface-variant)',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word'
                }}
              >
                {v.log}
              </span>
            </div>
          ))}
        </div>
      </SectionCard>
    )
  }

  // 6. 我的收藏横滑条（整宽）
  if (favResources.length > 0) {
    fullCards.push(
      <SectionCard
        minH={DECK_MIN_H}
        key="favorites"
        icon={<FiStar size={18} color="var(--primary)" />}
        title="我的收藏"
        right={<span style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>{favResources.length} 个</span>}
      >
        <div style={{ display: 'flex', gap: '12px', overflowX: 'auto', scrollbarWidth: 'none' }}>
          {favResources.slice(0, 8).map((r) => (
            <M3Card
              key={String(r.id)}
              variant="filled"
              shape="sm"
              padding="12px"
              onClick={() => setFavDetail(r)}
              ariaLabel={`查看收藏：${r.name}`}
              style={{ flexShrink: 0, width: '190px' }}
            >
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--on-surface)', marginBottom: '4px', whiteSpace: 'normal', wordBreak: 'break-word' }}>
                {r.name}
              </div>
              <div style={{ fontSize: '12px', lineHeight: '18px', color: 'var(--on-surface-variant)', whiteSpace: 'normal', wordBreak: 'break-word' }}>
                {r.introduction || r.category}
              </div>
            </M3Card>
          ))}
        </div>
      </SectionCard>
    )
  }

  // 7. 快捷功能入口
  const quickAll: { label: string; page: Page; Icon: React.ComponentType<{ size?: number }> }[] = [
    { label: '资源库', page: 'library', Icon: FiGlobe },
    { label: '链接', page: 'links', Icon: FiLink },
    { label: '浏览器', page: 'browser', Icon: FiExternalLink },
    { label: '下载', page: 'downloads', Icon: FiDownload }
  ]
  halfCards.push(
    <SectionCard minH={DECK_MIN_H} key="quick" icon={<FiExternalLink size={18} color="var(--primary)" />} title="快捷入口">
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {quickAll.map((q) => (
          <M3Button
            key={q.page}
            size="s"
            variant="tonal"
            ariaLabel={q.label}
            leading={<q.Icon size={16} />}
            onClick={() => setPage(q.page)}
          >
            {q.label}
          </M3Button>
        ))}
      </div>
    </SectionCard>
  )

  // 8. 数据状态
  halfCards.push(
    <SectionCard
      minH={DECK_MIN_H}
      key="status"
      icon={<FiGlobe size={18} color={offline ? 'var(--error)' : 'var(--primary)'} />}
      title="数据状态"
      right={
        <span
          style={{
            padding: '0 10px',
            height: '24px',
            lineHeight: '24px',
            borderRadius: '999px',
            background: offline ? 'var(--error-container)' : 'var(--primary-container)',
            color: offline ? 'var(--on-error-container)' : 'var(--on-primary-container)',
            fontSize: '12px',
            fontWeight: 600
          }}
        >
          {offline ? '离线' : '在线'}
        </span>
      }
    >
      <span style={{ fontSize: '13px', lineHeight: '20px', color: 'var(--on-surface-variant)' }}>
        更新渠道：
        <span style={{ color: 'var(--on-surface)' }}>
          {osPlatform !== 'win32' ? 'GitHub' : '全球官方（GitHub）'}
        </span>
        {offline && '（远程暂不可达，展示本地缓存）'}
      </span>
    </SectionCard>
  )

  // 9. 更新检查
  halfCards.push(
    <SectionCard minH={DECK_MIN_H} key="update" icon={<FiDownload size={18} color="var(--primary)" />} title="检查更新">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
        <span style={{ fontSize: '13px', color: 'var(--on-surface-variant)', flex: 1, minWidth: '140px' }}>
          {updateResult
            ? updateResult.hasUpdate
              ? `发现新版本 v${updateResult.latest}`
              : '已是最新版本'
            : '点右侧按钮检查是否有新版本'}
        </span>
        <M3Button
          size="s"
          variant="outlined"
          leading={<FiCheck size={15} />}
          onClick={() => void runCheckUpdate()}
        >
          {checking ? '检查中…' : '检查'}
        </M3Button>
      </div>
    </SectionCard>
  )

  const allCards = [...fullCards, ...halfCards]

  return (
    <GlassPullRefresh onRefresh={onPullRefresh}>
      <div style={{ padding: '4px 24px 24px' }}>
        <M3TopBar
          title="主页"
          mb={12}
          actions={
            <>
              <M3Segmented
                ariaLabel="主页布局"
                options={LAYOUTS.map((l) => ({ key: l, label: LAYOUT_META[l].label, icon: LAYOUT_META[l].icon, title: LAYOUT_META[l].label }))}
                value={layout}
                onChange={(l) => void saveConfig({ homeLayout: l })}
                layoutId="home-layout-seg"
              />
              <M3Button
                size="xs"
                variant="tonal"
                leading={<FiRefreshCw size={14} />}
                disabled={resources.length === 0}
                onClick={reshuffle}
              >
                换一批
              </M3Button>
            </>
          }
        />

        {layout === 'stacked' ? (
          <StackedDeck cards={allCards} />
        ) : layout === 'compact' ? (
          <div style={COMPACT_GRID}>
            {fullCards.map((c) => (
              <div key={(c as React.ReactElement).key ?? undefined} style={{ gridColumn: '1 / -1' }}>
                {c}
              </div>
            ))}
            {halfCards.map((c) => c)}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {fullCards.map((c) => c)}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>{halfCards}</div>
          </div>
        )}

        {picks.length === 0 && resources.length === 0 && (
          <EmptyState
            icon={<FiHome />}
            title="暂无推荐资源"
            description="平台还没有发布资源，或当前处于离线模式"
            action={
              <M3Button size="s" variant="outlined" onClick={() => void refreshData(true)}>
                重新加载
              </M3Button>
            }
          />
        )}

        <ResourceDetailModal resource={selected} isOpen={detailOpen} onClose={() => setDetailOpen(false)} />
        <ResourceDetailModal resource={favDetail} isOpen={favDetail !== null} onClose={() => setFavDetail(null)} />
      </div>
    </GlassPullRefresh>
  )
}
