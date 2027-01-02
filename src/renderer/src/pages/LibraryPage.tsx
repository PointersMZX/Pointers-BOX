// 资源库（v2.8.0 M3E 重写）：桌面左侧分类列表（surfaceContainerLow 面板）+ 右侧内容；
// 窄屏分类条（M3 筛选芯片）；M3 搜索栏 + 排序菜单 + 刷新；资源卡片网格；居中 M3 详情弹窗。
import {
  FiBookOpen,
  FiCheck,
  FiChevronDown,
  FiChevronUp,
  FiFilter,
  FiRefreshCw,
  FiSearch
} from 'react-icons/fi'
import { useEffect, useMemo, useState } from 'react'
import type { Resource } from '../../../shared/types'
import EmptyState from '../components/EmptyState'
import ResourceCard from '../components/ResourceCard'
import ResourceDetailModal from '../components/ResourceDetailModal'
import GlassPullRefresh from '../components/GlassPullRefresh'
import { CardGridSkeleton } from '../components/Skeletons'
import M3Button from '../components/m3/M3Button'
import M3Chip from '../components/m3/M3Chip'
import M3SearchBar from '../components/m3/M3SearchBar'
import M3TopBar from '../components/m3/M3TopBar'
import { useDataStore } from '../store/dataStore'
import { useFavoritesStore } from '../store/favoritesStore'
import {
  ALL_CATEGORY,
  FAV_CATEGORY,
  SORT_MODES,
  buildCategoryTree,
  filterResources,
  normalizeSort,
  sortResources,
  type SortMode
} from '../utils/library'

const SORT_LS_KEY = 'pbox-lib-sort'

function readSort(): SortMode {
  if (typeof localStorage === 'undefined') return normalizeSort(undefined)
  try {
    return normalizeSort(JSON.parse(localStorage.getItem(SORT_LS_KEY) ?? 'null'))
  } catch {
    return normalizeSort(undefined)
  }
}

const GRID: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))',
  gap: '12px',
  alignItems: 'start'
}

export default function LibraryPage() {
  const resources = useDataStore((s) => s.resources)
  const loaded = useDataStore((s) => s.loaded)
  const refreshData = useDataStore((s) => s.refresh)
  const [category, setCategory] = useState<string>(ALL_CATEGORY)
  const [keyword, setKeyword] = useState('')
  const [collapsed, setCollapsed] = useState(false)
  const [sort, setSort] = useState<SortMode>(readSort)
  const [sortOpen, setSortOpen] = useState(false)
  const [selected, setSelected] = useState<Resource | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(SORT_LS_KEY, JSON.stringify(sort))
    } catch {
      // 持久化失败不影响功能
    }
  }, [sort])

  const favIds = useFavoritesStore((s) => s.ids)
  const tree = useMemo(() => {
    const base = buildCategoryTree(resources)
    if (favIds.size > 0) {
      base.splice(1, 0, { name: FAV_CATEGORY, count: favIds.size })
    }
    return base
  }, [resources, favIds])
  const filtered = useMemo(() => {
    const base =
      category === FAV_CATEGORY
        ? resources.filter((r) => favIds.has(String(r.id)))
        : filterResources(resources, category, keyword)
    return sortResources(base, sort)
  }, [resources, category, keyword, sort, favIds])
  const sortLabel = SORT_MODES.find((m) => m.value === sort)?.label ?? '排序'

  const openDetail = (r: Resource): void => {
    setSelected(r)
    setDetailOpen(true)
  }

  const onRefresh = async (): Promise<void> => {
    setRefreshing(true)
    try {
      await refreshData(true)
    } finally {
      setRefreshing(false)
    }
  }

  if (!loaded) {
    return (
      <div style={{ padding: '8px 24px 24px' }}>
        <div style={{ height: '16px', width: '220px', marginBottom: '16px', borderRadius: '8px', background: 'var(--surface-container-high)' }} />
        <CardGridSkeleton count={6} />
      </div>
    )
  }

  if (loaded && resources.length === 0) {
    return (
      <EmptyState
        icon={<FiBookOpen />}
        title="资源库为空"
        description="平台还没有发布资源，或当前处于离线模式"
      />
    )
  }

  // 窄屏：横向滚动分类条（M3 筛选芯片）
  const categoryChips = (
    <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '8px', marginBottom: '8px', scrollbarWidth: 'none' }}>
      {tree.map((node) => (
        <M3Chip
          key={node.name}
          selected={category === node.name}
          count={node.count}
          onClick={() => setCategory(node.name)}
          title={node.name}
        >
          {node.name}
        </M3Chip>
      ))}
    </div>
  )

  return (
    <div style={{ display: 'flex', height: '100%', minHeight: 0 }}>
      {/* 左侧分类列表（桌面/宽屏） */}
      <aside
        className="pbox-lib-side"
        style={{
          width: '200px',
          flexShrink: 0,
          background: 'var(--surface-container-low)',
          borderRight: '1px solid var(--outline-variant)',
          padding: '12px',
          overflowY: 'auto'
        }}
      >
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            padding: '8px 10px',
            borderRadius: 'var(--shape-sm)',
            background: 'transparent',
            border: 'none',
            color: 'var(--on-surface-variant)',
            cursor: 'pointer',
            marginBottom: '4px'
          }}
        >
          <span style={{ fontSize: '13px', fontWeight: 700 }}>分类</span>
          {collapsed ? <FiChevronDown size={16} /> : <FiChevronUp size={16} />}
        </button>
        {!collapsed && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            {tree.map((node) => {
              const active = category === node.name
              return (
                <button
                  key={node.name}
                  type="button"
                  aria-current={active ? 'true' : undefined}
                  onClick={() => setCategory(node.name)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    padding: '8px 12px',
                    borderRadius: '999px',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '13px',
                    fontWeight: active ? 600 : 400,
                    background: active ? 'var(--secondary-container)' : 'transparent',
                    color: active ? 'var(--on-secondary-container)' : 'var(--on-surface-variant)',
                    textAlign: 'left'
                  }}
                >
                  <span style={{ whiteSpace: 'normal', wordBreak: 'break-word' }}>{node.name}</span>
                  <span
                    style={{
                      flexShrink: 0,
                      padding: '0 8px',
                      height: '20px',
                      lineHeight: '20px',
                      borderRadius: '999px',
                      background: active ? 'var(--surface-container)' : 'var(--surface-container-highest)',
                      color: active ? 'var(--on-secondary-container)' : 'var(--on-surface-variant)',
                      fontSize: '11px',
                      fontWeight: 600
                    }}
                  >
                    {node.count}
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </aside>

      {/* 右侧：下拉刷新 + 搜索/排序 + 资源网格 */}
      <div style={{ flex: 1, minWidth: 0, height: '100%' }}>
        <GlassPullRefresh onRefresh={() => refreshData(true)}>
          <div style={{ padding: '4px 24px 24px', minHeight: '100%' }}>
            <M3TopBar
              title="资源库"
              subtitle={`共 ${resources.length} 个资源`}
              mb={12}
              actions={
                <M3Button
                  size="s"
                  variant="tonal"
                  leading={<FiRefreshCw size={15} />}
                  disabled={refreshing}
                  onClick={() => void onRefresh()}
                >
                  {refreshing ? '刷新中…' : '刷新'}
                </M3Button>
              }
            />

            {/* 窄屏分类条 */}
            <div className="pbox-lib-chips">{categoryChips}</div>

            {/* 搜索 + 排序 */}
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '16px' }}>
              <M3SearchBar
                value={keyword}
                onChange={setKeyword}
                placeholder="搜索名称或简介…"
                ariaLabel="搜索资源"
                style={{ flex: '1 1 220px', minWidth: '180px', maxWidth: '420px', height: '48px' }}
              />
              <div style={{ position: 'relative', marginLeft: 'auto' }}>
                <M3Button
                  size="s"
                  variant="outlined"
                  ariaLabel="排序方式"
                  leading={<FiFilter size={15} />}
                  trailing={<FiChevronDown size={15} />}
                  onClick={() => setSortOpen((o) => !o)}
                >
                  {sortLabel}
                </M3Button>
                {sortOpen && (
                  <>
                    <div
                      style={{ position: 'fixed', inset: 0, zIndex: 29 }}
                      onClick={() => setSortOpen(false)}
                      aria-hidden
                    />
                    <div
                      role="menu"
                      style={{
                        position: 'absolute',
                        right: 0,
                        top: 'calc(100% + 6px)',
                        zIndex: 30,
                        minWidth: '190px',
                        padding: '6px',
                        borderRadius: 'var(--shape-md)',
                        background: 'var(--surface-container-high)',
                        boxShadow: 'var(--elev-2)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '2px'
                      }}
                    >
                      {SORT_MODES.map((m) => (
                        <button
                          key={m.value}
                          type="button"
                          role="menuitemradio"
                          aria-checked={sort === m.value}
                          onClick={() => {
                            setSort(m.value)
                            setSortOpen(false)
                          }}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '8px',
                            padding: '8px 12px',
                            borderRadius: 'var(--shape-sm)',
                            border: 'none',
                            cursor: 'pointer',
                            background: sort === m.value ? 'var(--secondary-container)' : 'transparent',
                            color: sort === m.value ? 'var(--on-secondary-container)' : 'var(--on-surface)',
                            fontSize: '13px',
                            textAlign: 'left'
                          }}
                        >
                          <span>{m.label}</span>
                          {sort === m.value && <FiCheck size={14} />}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>

            {filtered.length > 0 ? (
              <div style={GRID}>
                {filtered.map((r) => (
                  <ResourceCard key={String(r.id)} resource={r} onOpen={openDetail} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<FiSearch />}
                title="没有匹配的资源"
                description="换个关键词或切换分类试试"
              />
            )}
          </div>
        </GlassPullRefresh>
      </div>

      <ResourceDetailModal resource={selected} isOpen={detailOpen} onClose={() => setDetailOpen(false)} />
    </div>
  )
}
