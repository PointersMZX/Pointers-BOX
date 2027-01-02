// 内置浏览器（v2.8.0 M3E 重写）：按平台分发——桌面用 webview，安卓/鸿蒙用浏览器面板。
// 桌面多标签浏览器：新建/关闭/拖拽排序；全部 webview 常驻挂载保留各标签会话；
// 后台标签闲置休眠（默认 5 分钟，设置页可调）——超时标签卸载 webview 释放渲染进程。
import { FiArrowLeft, FiArrowRight, FiGlobe, FiHome, FiPlus, FiRefreshCw, FiX } from 'react-icons/fi'
import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react'
import { DEFAULT_START_URL, normalizeAddressInput } from '../../../shared/browser'
import type { PBoxWebview, WebviewFailLoadEvent, WebviewNavigateEvent } from '../types/webview'
import { useBrowserStore, shouldSleepTab } from '../store/browserStore'
import { useUiStore } from '../store/uiStore'
import { useDownloadStore } from '../store/downloadStore'
import { backend } from '../platform'
import EmptyState from '../components/EmptyState'
import M3Button from '../components/m3/M3Button'
import M3Dialog from '../components/m3/M3Dialog'
import M3IconButton from '../components/m3/M3IconButton'
import M3Progress from '../components/m3/M3Progress'
import M3SearchBar from '../components/m3/M3SearchBar'
import AndroidBrowserPage from './AndroidBrowserPage'

export default function BrowserPage() {
  const platform = useUiStore((s) => s.platform)
  return platform === 'android' || platform === 'harmony' ? <AndroidBrowserPage /> : <ElectronBrowserPage />
}

function ElectronBrowserPage() {
  const tabs = useBrowserStore((s) => s.tabs)
  const activeId = useBrowserStore((s) => s.activeId)
  const newTab = useBrowserStore((s) => s.newTab)
  const closeTab = useBrowserStore((s) => s.closeTab)
  const setActive = useBrowserStore((s) => s.setActive)
  const updateTab = useBrowserStore((s) => s.updateTab)
  const reorderTabs = useBrowserStore((s) => s.reorderTabs)
  const resetAllTabs = useBrowserStore((s) => s.resetAllTabs)
  const activeTab = tabs.find((t) => t.id === activeId) ?? tabs[0]
  const sleepMinutes = useDownloadStore((s) => s.config?.tabSleepMinutes ?? 5)

  const webviewRefs = useRef(new Map<string, PBoxWebview>())
  const initialUrls = useRef(new Map<string, string>())
  const lastUrls = useRef(new Map<string, string>())
  const activeIdRef = useRef(activeId)
  activeIdRef.current = activeId
  const dragIdx = useRef(0)

  const [address, setAddress] = useState(activeTab?.url ?? DEFAULT_START_URL)
  const [loading, setLoading] = useState(false)
  const [canBack, setCanBack] = useState(false)
  const [canForward, setCanForward] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [readyTabs, setReadyTabs] = useState<Set<string>>(() => new Set())
  const [awakeIds, setAwakeIds] = useState<Set<string>>(() => new Set(tabs.map((t) => t.id)))

  useEffect(() => {
    if (sleepMinutes <= 0) {
      setAwakeIds(new Set(useBrowserStore.getState().tabs.map((t) => t.id)))
      return
    }
    const tick = (): void => {
      const s = useBrowserStore.getState()
      const next = new Set<string>()
      for (const t of s.tabs) {
        if (!shouldSleepTab(t, s.activeId, sleepMinutes)) next.add(t.id)
      }
      setAwakeIds(next)
    }
    tick()
    const timer = window.setInterval(tick, 60_000)
    return () => window.clearInterval(timer)
  }, [sleepMinutes])

  useEffect(() => {
    const missing = tabs.filter((t) => !awakeIds.has(t.id))
    if (missing.length === 0) return
    const ids = new Set(missing.map((t) => t.id))
    setReadyTabs((prev) => {
      const next = new Set([...prev].filter((x) => !ids.has(x)))
      return next.size === prev.size ? prev : next
    })
    for (const t of missing) {
      initialUrls.current.set(t.id, t.url)
      webviewRefs.current.delete(t.id)
    }
  }, [awakeIds, tabs])

  const bindWebview = useCallback(
    (id: string) => (el: PBoxWebview | null): void => {
      if (!el) {
        webviewRefs.current.delete(id)
        return
      }
      webviewRefs.current.set(id, el)
      if (!initialUrls.current.has(id)) {
        const url = useBrowserStore.getState().tabs.find((t) => t.id === id)?.url
        initialUrls.current.set(id, url ?? DEFAULT_START_URL)
      }
      const wv = el as PBoxWebview & { __pboxBound?: boolean }
      if (wv.__pboxBound) return
      wv.__pboxBound = true
      const onNavigate = (e: WebviewNavigateEvent): void => {
        lastUrls.current.set(id, e.url)
        useBrowserStore.getState().updateTab(id, { url: e.url })
        if (activeIdRef.current === id) {
          setAddress(e.url)
          setError(null)
        }
      }
      const onStart = (): void => {
        if (activeIdRef.current === id) setLoading(true)
      }
      const onStop = (): void => {
        if (activeIdRef.current !== id) return
        setLoading(false)
        setCanBack(wv.canGoBack())
        setCanForward(wv.canGoForward())
      }
      const onFail = (e: WebviewFailLoadEvent): void => {
        if (activeIdRef.current === id && e.errorCode !== -3) {
          setError(`页面加载失败（${e.errorCode}）`)
        }
      }
      const onTitle = (e: { title: string }): void => {
        useBrowserStore.getState().updateTab(id, { title: e.title.trim() || '新标签页' })
      }
      const onReady = (): void => {
        setReadyTabs((prev) => new Set(prev).add(id))
        if (activeIdRef.current === id) {
          setCanBack(wv.canGoBack())
          setCanForward(wv.canGoForward())
        }
      }
      wv.addEventListener('dom-ready', onReady)
      wv.addEventListener('did-navigate', onNavigate)
      wv.addEventListener('did-navigate-in-page', onNavigate)
      wv.addEventListener('did-start-loading', onStart)
      wv.addEventListener('did-stop-loading', onStop)
      wv.addEventListener('did-fail-load', onFail)
      wv.addEventListener('page-title-updated', onTitle as never)
    },
    []
  )

  useEffect(() => {
    setAddress(activeTab?.url ?? DEFAULT_START_URL)
    setError(null)
    const wv = webviewRefs.current.get(activeId)
    if (wv && readyTabs.has(activeId)) {
      setCanBack(wv.canGoBack())
      setCanForward(wv.canGoForward())
    } else {
      setCanBack(false)
      setCanForward(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, readyTabs])

  useEffect(() => {
    const wv = webviewRefs.current.get(activeId)
    if (!wv || !activeTab || !readyTabs.has(activeId)) return
    const last = lastUrls.current.get(activeId)
    if (activeTab.url && activeTab.url !== last) {
      lastUrls.current.set(activeId, activeTab.url)
      void wv.loadURL(activeTab.url)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab?.url, activeId, readyTabs])

  const go = (raw: string): void => {
    const url = normalizeAddressInput(raw)
    if (!activeTab) return
    lastUrls.current.set(activeTab.id, url)
    setAddress(url)
    updateTab(activeTab.id, { url })
    void webviewRefs.current.get(activeTab.id)?.loadURL(url)
  }

  const doReset = async (): Promise<void> => {
    setConfirmReset(false)
    setResetting(true)
    try {
      await backend.resetBrowserSession()
      webviewRefs.current.forEach((wv) => {
        try {
          wv.clearHistory()
        } catch {
          // 未就绪的 webview 无法清理，忽略
        }
      })
      lastUrls.current.clear()
      resetAllTabs()
    } finally {
      setResetting(false)
    }
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* 标签条（新建/关闭/拖拽排序；M3E 胶囊标签） */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
          padding: '8px 12px 4px',
          overflowX: 'auto',
          scrollbarWidth: 'none'
        }}
      >
        {tabs.map((t, i) => {
          const active = t.id === activeId
          return (
            <div
              key={t.id}
              draggable
              onDragStart={() => {
                dragIdx.current = i
              }}
              onDragOver={(e: DragEvent) => e.preventDefault()}
              onDrop={() => reorderTabs(dragIdx.current, i)}
              role="tab"
              aria-selected={active}
              onClick={() => setActive(t.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 8px 6px 14px',
                minWidth: '120px',
                maxWidth: '200px',
                borderRadius: '999px',
                background: active ? 'var(--secondary-container)' : 'transparent',
                color: active ? 'var(--on-secondary-container)' : 'var(--on-surface-variant)',
                cursor: 'pointer',
                flexShrink: 0,
                transition: 'background-color .18s ease'
              }}
            >
              <span
                title={t.url}
                style={{
                  flex: 1,
                  fontSize: '12px',
                  fontWeight: active ? 600 : 400,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}
              >
                {t.title}
              </span>
              <M3IconButton
                ariaLabel={`关闭标签页：${t.title}`}
                icon={<FiX size={12} />}
                size="xs"
                onClick={(e) => {
                  e?.stopPropagation()
                  closeTab(t.id)
                }}
              />
            </div>
          )
        })}
        <M3IconButton ariaLabel="新建标签页" title="新建标签页" icon={<FiPlus size={18} />} size="s" onClick={() => newTab()} />
      </div>

      {/* 导航控制栏（后退/前进/刷新/重置 + M3 搜索栏 + 前往） */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          go(address)
        }}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          padding: '4px 12px 10px',
          borderBottom: '1px solid var(--outline-variant)',
          position: 'relative',
          zIndex: 1,
          flexWrap: 'wrap'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
          <M3IconButton
            ariaLabel="后退"
            icon={<FiArrowLeft size={18} />}
            size="s"
            disabled={!canBack}
            onClick={() => webviewRefs.current.get(activeId)?.goBack()}
          />
          <M3IconButton
            ariaLabel="前进"
            icon={<FiArrowRight size={18} />}
            size="s"
            disabled={!canForward}
            onClick={() => webviewRefs.current.get(activeId)?.goForward()}
          />
          <M3IconButton
            ariaLabel="刷新"
            icon={<FiRefreshCw size={17} />}
            size="s"
            onClick={() => {
              setLoading(true)
              webviewRefs.current.get(activeId)?.reload()
            }}
          />
          <M3IconButton
            ariaLabel="重置（清除登录状态）"
            title="重置（清除登录状态）"
            icon={<FiHome size={17} />}
            size="s"
            onClick={() => setConfirmReset(true)}
          />
        </div>
        <M3SearchBar
          value={address}
          onChange={setAddress}
          placeholder="输入网址，回车访问"
          ariaLabel="地址栏"
          style={{ flex: '1 1 240px', height: '44px', minWidth: '160px' }}
        />
        <M3Button size="s" variant="filled" type="submit">
          {loading ? '加载中…' : '前往'}
        </M3Button>
      </form>

      {/* 加载进度指示 */}
      <M3Progress value={loading ? 35 : 0} height={2} ariaLabel="页面加载进度" style={{ borderRadius: 0 }} />

      {/* WebView 多标签（活动标签 + 未休眠后台标签挂载；休眠标签卸载释放内存） */}
      <div style={{ flex: 1, minHeight: 0, position: 'relative', background: 'var(--surface)' }}>
        {error ? (
          <EmptyState
            icon={<FiGlobe />}
            title="页面无法访问"
            description={error}
            action={
              <M3Button size="s" variant="outlined" onClick={() => go(address)}>
                重试
              </M3Button>
            }
          />
        ) : null}
        {tabs.map((t) =>
          awakeIds.has(t.id) ? (
            <webview
              key={t.id}
              ref={bindWebview(t.id)}
              src={initialUrls.current.get(t.id) ?? t.url}
              partition="pbox-mem"
              allowpopups={true}
              style={{
                display: t.id === activeId ? 'flex' : 'none',
                width: '100%',
                height: '100%',
                position: 'absolute',
                top: 0,
                left: 0
              }}
            />
          ) : null
        )}
      </div>

      {/* 重置确认框 */}
      <M3Dialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        ariaLabel="重置浏览器会话"
        title="重置浏览器会话"
        maxW="420px"
        actions={
          <>
            <M3Button size="s" variant="text" onClick={() => setConfirmReset(false)}>
              取消
            </M3Button>
            <M3Button size="s" variant="danger" disabled={resetting} onClick={() => void doReset()}>
              {resetting ? '重置中…' : '确认重置'}
            </M3Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <p style={{ margin: 0, fontSize: '14px', lineHeight: '20px', color: 'var(--on-surface)' }}>
            将清除浏览器的 Cookie、缓存与登录状态，所有标签回到起始页。
          </p>
          <p style={{ margin: 0, fontSize: '12px', color: 'var(--on-surface-variant)' }}>
            此操作不可撤销，确定继续吗？
          </p>
        </div>
      </M3Dialog>
    </div>
  )
}
