import { ChakraProvider, useColorMode, useToast, Box, Flex } from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import type { Page } from '../../shared/routes'
import { isMobileLayout } from '../../shared/platformPages'
import { backend, castPage, currentPlatform } from './platform'
import { useUiStore } from './store/uiStore'
import { useDataStore } from './store/dataStore'
import { useDownloadStore } from './store/downloadStore'
import { useThemeStore } from './store/themeStore'
import { useAccountStore } from './store/accountStore'
import { useFavoritesStore } from './store/favoritesStore'
import { buildTheme } from './theme/buildTheme'
import { PAGE_ENTER, PAGE_ENTER_ACTIVE } from './theme/motion'
import Sidebar from './components/Sidebar'
import BottomNav from './components/BottomNav'
import StatusBar from './components/StatusBar'
import AnnouncementModal from './components/AnnouncementModal'
import UpdatePrompt from './components/UpdatePrompt'
import Onboarding from './components/Onboarding'
import LoginPage from './components/account/LoginPage'
import HomePage from './pages/HomePage'
import LibraryPage from './pages/LibraryPage'
import LinksPage from './pages/LinksPage'
import BrowserPage from './pages/BrowserPage'
import DownloadsPage from './pages/DownloadsPage'
import SettingsPage from './pages/SettingsPage'

function renderPage(page: Page) {
  switch (page) {
    case 'home':
      return <HomePage />
    case 'library':
      return <LibraryPage />
    case 'links':
      return <LinksPage />
    case 'browser':
      return <BrowserPage />
    case 'downloads':
      return <DownloadsPage />
    case 'settings':
      return <SettingsPage />
  }
}

// v2.7.0 M3E：液态玻璃背景与指针液体跟随已退役（材质链整体换为 M3 色调面 token）

function ThemedShell() {
  const page = useUiStore((s) => s.page)
  const themeKey = useThemeStore((s) => s.themeKey)
  const accent = useThemeStore((s) => s.accent)
  // v2.6.0：鸿蒙壳与 Android 同构移动布局（底栏导航、无侧栏）
  // v2.7.0：鸿蒙 PC（2in1）壳注入 __pboxHarmonyPc → 走桌面布局（侧栏 + 状态栏）
  const platform = useUiStore((s) => s.platform)
  const harmonyPc =
    typeof window !== 'undefined' &&
    (window as { __pboxHarmonyPc?: boolean }).__pboxHarmonyPc === true
  const isAndroid = isMobileLayout(platform, harmonyPc)
  // v2.8.2：桌面窗口收窄到 M3E compact（<600px）时切换为移动布局（底栏导航、隐藏侧栏与状态栏），
  // 窗口拉宽（≥600px）自动恢复侧栏布局
  const [compactWidth, setCompactWidth] = useState(false)
  useEffect(() => {
    const sync = (): void => setCompactWidth(window.innerWidth <= 599)
    sync()
    window.addEventListener('resize', sync)
    return () => window.removeEventListener('resize', sync)
  }, [])
  const mobileLayout = isAndroid || compactWidth
  const toast = useToast()
  const shownWarnings = useRef('')
  const shellRef = useRef<HTMLDivElement>(null)
  const { setColorMode } = useColorMode()
  // v2.6.0：首启引导（新装 onboarded=false）——引导期间挂起公告（渠道固定 GitHub，无渠道弹窗）
  // v2.7.0：应用设置引导在账号门之后运行（账号系统接管首启判定）
  const [needAppSetup, setNeedAppSetup] = useState(false)
  // v2.7.0 账号门：phase !== 'active' 时整屏登录/首启页覆盖主界面
  const phase = useAccountStore((s) => s.phase)
  // v2.3.0：平台公告启动弹窗——公告数据首次到达即弹一次（同一会话内关闭后不重弹）；
  // 与首启引导互斥（v2.6.0 渠道固定，无渠道未选状态）
  const [announceOpen, setAnnounceOpen] = useState(false)
  const announceShown = useRef(false)

  // 主题切换 → 内置组件明暗模式（v2.1.0：移除弹跳动画，纯切换）
  useEffect(() => {
    setColorMode(themeKey)
  }, [themeKey, setColorMode])

  // 平台探测 + 数据引导 + 托盘跳转监听 + 主题配置加载 + 收藏加载 + 账号系统引导
  useEffect(() => {
    useUiStore.getState().setPlatform(currentPlatform())
    void useDataStore.getState().bootstrap()
    void useFavoritesStore.getState().bootstrap()
    // v2.7.0：账号系统初始化（迁移/渠道/首启/自动登入决策）
    void useAccountStore.getState().bootstrap()
    void backend
      .getConfig()
      .then((cfg) => {
        useThemeStore.getState().applyLocal(cfg.theme, cfg.accent)
        if (!cfg.onboarded) setNeedAppSetup(true)
      })
      .catch(() => {})
    const off = backend.onNavigate((p) => {
      const target = castPage(p)
      if (target) useUiStore.getState().setPage(target)
    })
    return () => off()
  }, [])

  // v2.1.0：窗口隐藏到托盘时暂停背景光斑动画（document.visibilitychange 在 Electron 窗口 hide 时触发）
  useEffect(() => {
    const onVisibility = (): void => {
      document.body.classList.toggle('pbox-bg-paused', document.hidden)
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  // 全局快捷键 Ctrl+1/2/4/5（PRD 2.3）
  useEffect(() => {
    const handler = (e: KeyboardEvent): void => {
      if (!(e.ctrlKey || e.metaKey)) return
      const map: Record<string, Page> = {
        Digit1: 'home',
        Numpad1: 'home',
        Digit2: 'library',
        Numpad2: 'library',
        Digit4: 'downloads',
        Numpad4: 'downloads',
        Digit5: 'settings',
        Numpad5: 'settings'
      }
      const target = e.code ? map[e.code] : undefined
      if (target) {
        e.preventDefault()
        useUiStore.getState().setPage(target)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  // 下载事件全局订阅：无论当前处于哪个页面都不丢事件（修复"无法开始下载"）
  useEffect(() => {
    const off = backend.onDownloadEvent((e) => {
      const store = useDownloadStore.getState()
      if (e.type === 'done') {
        const task = store.tasks.find((t) => t.id === e.id)
        store.applyEvent(e)
        if (e.state === 'completed') {
          toast({
            title: `下载完成：${task?.filename ?? ''}`.trim(),
            status: 'success',
            duration: 2500,
            position: 'top',
            isClosable: true
          })
        } else if (e.state === 'cancelled') {
          // 用户主动取消：轻提示（半成品文件已在主进程清理）
          toast({
            title: `已取消下载：${task?.filename ?? ''}`.trim(),
            status: 'info',
            duration: 2000,
            position: 'top'
          })
        } else {
          toast({
            title: `下载失败：${task?.filename ?? ''}（请检查下载目录权限）`.trim(),
            status: 'error',
            duration: 5000,
            position: 'top',
            isClosable: true
          })
        }
        return
      }
      store.applyEvent(e)
    })
    return () => off()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 数据告警提示（PRD 7.6：解析失败弹出错误提示）
  useEffect(() => {
    const warnings = useDataStore.getState().warnings
    const key = warnings.join('|')
    if (warnings.length > 0 && key !== shownWarnings.current) {
      shownWarnings.current = key
      for (const w of warnings.slice(0, 3)) {
        toast({ title: w, status: 'warning', duration: 5000, isClosable: true, position: 'top' })
      }
    }
  })

  // v2.3.0：公告启动弹窗（数据首达即弹一次；账号门/应用设置引导期间不弹）
  const announcement = useDataStore((s) => s.announcement)
  const gateOpen = phase !== 'active' || needAppSetup
  useEffect(() => {
    if (!announcement || announceShown.current || gateOpen) return
    announceShown.current = true
    setAnnounceOpen(true)
  }, [announcement, gateOpen])

  return (
    // v2.6.0 全局液态玻璃：根容器不再铺实色背景——body 的主题渐变（折射源）与
    // WebGL 玻璃叠层（zIndex 0）必须透到这里，实色 appbg 会把整块玻璃层盖死
    <Box ref={shellRef} h="100vh" bg="transparent" position="relative" zIndex={1}>
      <Flex h="full" direction="column" overflow="hidden">
        <Flex flex="1" minH={0}>
          {/* v2.0.0：Android 手机端以底部导航栏替代侧边栏（竖屏/横屏均适配） */}
          {!mobileLayout && <Sidebar />}
          <Box flex="1" minW={0} overflowY="auto" paddingBottom={mobileLayout ? '84px' : 0}>
            {/* v2.3.0：页面切换柔和淡入（仅入场，无过冲；key 触发重挂载动画） */}
            <motion.div
              key={page}
              initial={PAGE_ENTER}
              animate={PAGE_ENTER_ACTIVE}
              style={{ height: '100%' }}
            >
              {renderPage(page)}
            </motion.div>
          </Box>
        </Flex>
        {/* 移动布局（安卓 / 窄窗口）隐藏状态栏（底栏已占据底部空间） */}
        {!mobileLayout && <StatusBar />}
      </Flex>
      {/* v2.7.0：账号门期间不渲染底栏（否则底栏 z-index 1200 会盖在整屏登录页上，看起来还能点） */}
      {mobileLayout && phase === 'active' && <BottomNav />}
      {/* v2.7.0：账号门（首启创建/登录/激活，整屏覆盖）+ 应用设置引导（账号门之后） */}
      {phase !== 'active' && <LoginPage />}
      {phase === 'active' && needAppSetup && (
        <Onboarding onDone={() => setNeedAppSetup(false)} />
      )}
      {/* v2.6.0：启动自动检测 + 新版本弹窗（全局，任何页面都生效） */}
      <UpdatePrompt />
      <AnnouncementModal
        announcement={announcement}
        open={announceOpen}
        onClose={() => setAnnounceOpen(false)}
      />
    </Box>
  )
}

// 主题 Provider 外壳：主题/强调色变化时重建主题对象（含全部 M3E 外观令牌与动画）
export default function App() {
  const themeKey = useThemeStore((s) => s.themeKey)
  const accent = useThemeStore((s) => s.accent)

  return (
    <ChakraProvider theme={buildTheme(themeKey, accent)}>
      {/* v2.7.0 M3E：M3 色调面 + 形状阶梯 + 弹簧动效（无液态玻璃材质链） */}
      <ThemedShell />
    </ChakraProvider>
  )
}
