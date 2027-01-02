// 设置（v2.8.0 M3E 重写）：M3 顶栏 + 用户卡（入口卡）→ 关于应用 / 版本日志 / 主题 /
// 更新检查 / 账号管理 / 下载设置 / 主页布局 / 配置管理 / 浏览器设置 / 权限；
// 版本日志内页 = 左侧版本号列表 + 右侧完整日志；设置子页（资料/权限/账号管理）独立路由。
import { useToast } from '@chakra-ui/react'
import { FiArrowLeft, FiCheck, FiDownload, FiFolder, FiRefreshCw, FiSave, FiUploadCloud } from 'react-icons/fi'
import { useEffect, useState } from 'react'
import type { HomeLayout, UpdateCheckResult, UpdateType } from '../../../shared/types'
import { versionDistance } from '../../../shared/semver'
import {
  ACCENT_PRESETS,
  canCustomizeAccent,
  DEFAULT_ACCENT,
  hexToRgb,
  rgbToHex,
  THEME_KEYS
} from '../../../shared/theme'
import type { ThemeKey } from '../../../shared/theme'
import M3Button from '../components/m3/M3Button'
import M3Card from '../components/m3/M3Card'
import M3Chip from '../components/m3/M3Chip'
import M3Progress from '../components/m3/M3Progress'
import M3Switch from '../components/m3/M3Switch'
import M3TextField from '../components/m3/M3TextField'
import M3TopBar from '../components/m3/M3TopBar'
import UserCard from '../components/account/UserCard'
import ProfilePage from '../components/account/ProfilePage'
import PermsPage from '../components/account/PermsPage'
import AccountsPage from '../components/account/AccountsPage'
import { useAccountStore } from '../store/accountStore'
import { useDataStore } from '../store/dataStore'
import { useDownloadStore } from '../store/downloadStore'
import { useUpdatePromptStore } from '../store/updatePromptStore'
import { useThemeStore } from '../store/themeStore'
import { useUiStore } from '../store/uiStore'
import { backend, DEFAULT_ANDROID_DOWNLOAD_DIR, openClaim } from '../platform'
import { UPDATE_CHANNEL_INFO } from '../../../shared/updateChannels'

function Section({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <M3Card padding="18px 20px" style={{ marginBottom: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '12px' }}>
        <span style={{ fontSize: '15px', lineHeight: '20px', fontWeight: 700, color: 'var(--on-surface)' }}>{title}</span>
        {right}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>{children}</div>
    </M3Card>
  )
}

/** 信息行（标签 + 值，可点击） */
function Row({ label, value, onClick }: { label: string; value?: string; onClick?: () => void }) {
  if (!value) return null
  return (
    <div
      onClick={onClick}
      title={onClick ? '点击打开群邀请页' : undefined}
      style={{
        display: 'flex',
        gap: '16px',
        fontSize: '13px',
        lineHeight: '20px',
        cursor: onClick ? 'pointer' : undefined
      }}
    >
      <span style={{ width: '88px', flexShrink: 0, color: 'var(--on-surface-variant)' }}>{label}</span>
      <span
        style={{
          color: 'var(--on-surface)',
          wordBreak: 'break-all',
          textDecoration: onClick ? 'underline dotted' : undefined
        }}
      >
        {value}
      </span>
    </div>
  )
}

// ── 主题外观（纯外观功能，不影响任何业务逻辑） ──────────────────

const THEME_LABELS: Record<ThemeKey, string> = {
  dark: '深色',
  light: '浅色'
}

const THEME_BADGE: Record<ThemeKey, string> = {
  dark: '深色',
  light: '浅色'
}

export function ThemePreview({ themeKey }: { themeKey: ThemeKey }) {
  const dark = themeKey === 'dark'
  return (
    <div
      style={{
        height: '64px',
        borderRadius: 'var(--shape-md)',
        marginBottom: '8px',
        background: dark ? '#000000' : '#ffffff',
        border: `1px solid ${dark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.14)'}`,
        position: 'relative',
        overflow: 'hidden'
      }}
    >
      {/* M3 色调面卡示意：surface 容器阶梯 + 大圆角 */}
      <div
        style={{
          position: 'absolute',
          left: '10%',
          top: '18%',
          width: '46%',
          height: '46%',
          borderRadius: '10px',
          background: dark ? '#1a1a1a' : '#eaeaea'
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: '28%',
          top: '54%',
          width: '60%',
          height: '30%',
          borderRadius: '14px',
          background: dark ? '#242424' : '#e2e2e2',
          boxShadow: dark ? '0 2px 8px rgba(0,0,0,0.5)' : '0 2px 8px rgba(0,0,0,0.12)'
        }}
      />
    </div>
  )
}

function ThemeSectionInner() {
  const themeKey = useThemeStore((s) => s.themeKey)
  const accent = useThemeStore((s) => s.accent)
  const setAppearance = useThemeStore((s) => s.setAppearance)
  const canCustom = canCustomizeAccent(themeKey)
  const rgb = hexToRgb(accent) ?? hexToRgb(DEFAULT_ACCENT)!

  const setChannel = (ch: 'r' | 'g' | 'b', v: string): void => {
    const n = Number(v)
    if (!Number.isFinite(n)) return
    const next = { ...rgb, [ch]: Math.min(255, Math.max(0, Math.round(n))) }
    setAppearance(themeKey, rgbToHex(next.r, next.g, next.b))
  }

  return (
    <>
      <span style={{ fontSize: '12px', lineHeight: '18px', color: 'var(--on-surface-variant)' }}>
        主题仅改变外观，不影响任何功能；纯黑/纯白基底 + 可自定义强调色（Material 3 Expressive）
      </span>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '12px' }}>
        {THEME_KEYS.map((k) => {
          const active = themeKey === k
          return (
            <button
              key={k}
              type="button"
              aria-pressed={active}
              onClick={() => setAppearance(k)}
              style={{
                borderRadius: 'var(--shape-lg)',
                border: active ? '2px solid var(--primary)' : '1px solid var(--outline-variant)',
                background: active ? 'var(--surface-container-high)' : 'transparent',
                padding: '10px',
                textAlign: 'left',
                cursor: 'pointer',
                position: 'relative',
                transition: 'border-color .18s ease, background-color .18s ease'
              }}
            >
              <ThemePreview themeKey={k} />
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '13px', fontWeight: active ? 700 : 400, color: 'var(--on-surface)' }}>
                  {THEME_LABELS[k]}
                </span>
                {active && <FiCheck size={15} color="var(--primary)" />}
              </div>
              <span style={{ position: 'absolute', right: '10px', top: '10px', fontSize: '9px', color: 'var(--on-surface-variant)' }}>
                {THEME_BADGE[k]}
              </span>
            </button>
          )
        })}
      </div>

      {canCustom ? (
        <div style={{ paddingTop: '10px', borderTop: '1px solid var(--outline-variant)' }}>
          <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--on-surface)', marginBottom: '8px' }}>主题颜色</div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
            {ACCENT_PRESETS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`选择颜色 ${c}`}
                aria-pressed={accent === c}
                onClick={() => setAppearance(themeKey, c)}
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '999px',
                  background: c,
                  border: accent === c ? '2px solid var(--on-surface)' : '1px solid var(--outline-variant)',
                  cursor: 'pointer'
                }}
              />
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
            <div
              style={{
                width: '72px',
                height: '44px',
                borderRadius: 'var(--shape-md)',
                background: accent,
                border: '1px solid var(--outline-variant)',
                flexShrink: 0
              }}
            />
            {(['r', 'g', 'b'] as const).map((ch) => (
              <div key={ch} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '11px', color: 'var(--on-surface-variant)', textTransform: 'uppercase' }}>{ch}</span>
                <M3TextField
                  size="sm"
                  value={String(rgb[ch])}
                  onChange={(v) => setChannel(ch, v)}
                  ariaLabel={`${ch} 通道`}
                  style={{ width: '72px' }}
                />
              </div>
            ))}
            <M3TextField
              size="sm"
              value={accent}
              onChange={(v) => {
                const t = v.trim()
                if (/^#[0-9a-fA-F]{6}$/.test(t) || /^#[0-9a-fA-F]{3}$/.test(t)) {
                  setAppearance(themeKey, t)
                }
              }}
              ariaLabel="十六进制强调色"
              style={{ width: '112px' }}
            />
          </div>
        </div>
      ) : (
        <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>
          挑选预设色或用 RGB 自定义（用于主按钮/进度条/焦点环；导航选中态零色不消费）
        </span>
      )}
    </>
  )
}

const QQ_GROUP_LINK = 'https://qm.qq.com/q/Y3C8nWKqME'

const ENTRY_ROW: React.CSSProperties = {
  display: 'flex',
  width: '100%',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '12px',
  textAlign: 'left',
  background: 'transparent',
  border: 'none',
  padding: 0,
  cursor: 'pointer'
}

export default function SettingsPage() {
  const box = useDataStore((s) => s.box)
  const versionLogs = useDataStore((s) => s.versionLogs)
  const refreshData = useDataStore((s) => s.refresh)
  const platform = useUiStore((s) => s.platform)
  const osPlatform = backend.platform
  const toast = useToast()

  const config = useDownloadStore((s) => s.config)
  const chooseDir = useDownloadStore((s) => s.chooseDir)
  const applyEvent = useDownloadStore((s) => s.applyEvent)

  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState<UpdateCheckResult | null>(null)
  const [downloading, setDownloading] = useState(false)
  const [downloaded, setDownloaded] = useState(false)
  const [updatePercent, setUpdatePercent] = useState(0)
  const [updateType, setUpdateType] = useState<'stable' | 'test'>('stable')
  const [autoCheck, setAutoCheck] = useState(false)
  const current = useAccountStore((s) => s.current)

  useEffect(() => {
    void backend.getConfig().then((cfg) => {
      setUpdateType(cfg.updateType ?? 'stable')
      setAutoCheck(cfg.autoCheckUpdate ?? false)
    }).catch(() => {})
  }, [])

  const [logPage, setLogPage] = useState(false)
  const [logIndex, setLogIndex] = useState(0)
  const [userPage, setUserPage] = useState<'profile' | 'perms' | 'accounts' | null>(null)
  useEffect(() => {
    if (useUiStore.getState().versionLogsDeepLink) {
      setLogPage(true)
      useUiStore.getState().consumeVersionLogsDeepLink()
    }
  }, [])

  useEffect(() => {
    const off = backend.onUpdateEvent((e) => {
      if (e.type === 'progress') {
        setDownloading(true)
        setUpdatePercent(e.percent)
        applyEvent({
          type: 'progress',
          task: {
            id: 'app-update',
            filename: 'Pointers-BOX 更新包',
            path: '',
            received: Math.round(e.percent),
            total: 100,
            percent: e.percent,
            bytesPerSecond: 0,
            paused: false,
            source: 'update'
          }
        })
      } else if (e.type === 'downloaded') {
        setDownloading(false)
        setDownloaded(true)
        applyEvent({ type: 'done', id: 'app-update', state: 'completed' })
      } else if (e.type === 'error') {
        setDownloading(false)
        toast({ title: `更新失败：${e.message}`, status: 'error', duration: 5000, position: 'top' })
      }
    })
    return () => off()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const [localVersion, setLocalVersion] = useState('')
  const [keepHistory, setKeepHistory] = useState(false)
  useEffect(() => {
    void backend.getConfig().then((cfg) => setKeepHistory(cfg.keepDownloadHistory)).catch(() => {})
  }, [])

  const onExportConfig = async (): Promise<void> => {
    const path = await backend.exportConfig()
    toast({
      title: path ? `配置已导出：${path}` : '已取消导出',
      status: path ? 'success' : 'info',
      duration: 4000,
      position: 'top'
    })
  }

  const onImportConfig = async (): Promise<void> => {
    const cfg = await backend.importConfig()
    if (!cfg) {
      toast({ title: '已取消导入或文件无效', status: 'info', duration: 3000, position: 'top' })
      return
    }
    useThemeStore.getState().applyLocal(cfg.theme, cfg.accent)
    void useDownloadStore.getState().loadConfig()
    toast({ title: '配置导入成功（含主题/路径/收藏）', status: 'success', duration: 3500, position: 'top' })
  }

  const onToggleHistory = async (): Promise<void> => {
    const next = !keepHistory
    setKeepHistory(next)
    await backend.setConfig({ keepDownloadHistory: next })
    void useDownloadStore.getState().loadConfig()
    toast({
      title: next ? '已开启下载历史（之后的完成任务将记录）' : '已关闭下载历史并保留现有记录',
      status: 'info',
      duration: 3500,
      position: 'top'
    })
  }
  useEffect(() => {
    backend.getAppVersion().then(setLocalVersion).catch(() => {})
  }, [])

  const onCheck = async (): Promise<void> => {
    setChecking(true)
    try {
      const res = await backend.checkUpdate()
      const forced = res.hasUpdate && !!res.latest && versionDistance(res.latest, res.current) >= 2
      setResult(res)
      if (res.hasUpdate) {
        useUpdatePromptStore.getState().open({ ...res, forced })
      }
    } finally {
      setChecking(false)
    }
  }

  const onDownload = async (): Promise<void> => {
    setDownloading(true)
    try {
      await backend.downloadUpdate()
    } catch (e) {
      setDownloading(false)
      toast({
        title: e instanceof Error ? e.message : '下载更新失败',
        status: 'error',
        duration: 5000,
        position: 'top'
      })
    }
  }

  const openNetdiskUpdate = (): void => {
    openClaim(UPDATE_CHANNEL_INFO.netdisk.fileUrl ?? '')
  }

  // 版本日志内页（M3E 窗口尺寸类适配）：
  // ・宽屏（≥840px，expanded）：左侧版本号列表（220px）+ 右侧完整日志两栏；
  // ・窄屏（<840px，安卓/手机/窄窗口）：版本号改为顶部横向芯片条 + 日志全宽整页滚动，
  //   不再出现「日志栏被挤成 4~5 字一行」的问题。
  if (logPage && versionLogs.length > 0) {
    const active = versionLogs[Math.min(logIndex, versionLogs.length - 1)]
    return (
      <div style={{ padding: '4px 24px 24px', maxWidth: '980px' }}>
        <M3TopBar title="版本日志" onBack={() => setLogPage(false)} backLabel="返回设置" mb={16} />
        <div className="pbox-log-wrap">
          {/* 窄屏：版本号横向芯片条 */}
          <div className="pbox-log-chips" role="tablist" aria-label="版本列表">
            {versionLogs.map((v, i) => {
              const isActive = i === Math.min(logIndex, versionLogs.length - 1)
              return (
                <M3Chip
                  key={v.version}
                  selected={isActive}
                  onClick={() => setLogIndex(i)}
                  title={v.version}
                >
                  {v.version}
                  {i === 0 ? ' 最新' : ''}
                </M3Chip>
              )
            })}
          </div>
          {/* 宽屏：版本号侧栏 */}
          <M3Card
            className="pbox-log-list"
            variant="outlined"
            padding="10px"
            style={{ width: '220px', flexShrink: 0, maxHeight: '70vh', overflowY: 'auto' }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              {versionLogs.map((v, i) => {
                const isActive = i === Math.min(logIndex, versionLogs.length - 1)
                return (
                  <button
                    key={v.version}
                    type="button"
                    onClick={() => setLogIndex(i)}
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
                      fontWeight: isActive ? 600 : 400,
                      background: isActive ? 'var(--secondary-container)' : 'transparent',
                      color: isActive ? 'var(--on-secondary-container)' : 'var(--on-surface-variant)',
                      textAlign: 'left'
                    }}
                  >
                    <span style={{ whiteSpace: 'normal', wordBreak: 'break-word' }}>{v.version}</span>
                    {i === 0 && (
                      <span
                        style={{
                          flexShrink: 0,
                          padding: '0 8px',
                          height: '20px',
                          lineHeight: '20px',
                          borderRadius: '999px',
                          background: 'var(--primary-container)',
                          color: 'var(--on-primary-container)',
                          fontSize: '10px',
                          fontWeight: 600
                        }}
                      >
                        最新
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </M3Card>
          {/* 日志正文：窄屏全宽整页滚动；宽屏占满剩余宽度 */}
          <M3Card className="pbox-log-content" padding="20px">
            <span
              style={{
                display: 'inline-block',
                padding: '0 10px',
                height: '24px',
                lineHeight: '24px',
                borderRadius: '999px',
                background: 'var(--secondary-container)',
                color: 'var(--on-secondary-container)',
                fontSize: '12px',
                fontWeight: 600,
                marginBottom: '12px'
              }}
            >
              {active?.version}
            </span>
            <p
              style={{
                margin: 0,
                fontSize: '13px',
                lineHeight: 1.9,
                color: 'var(--on-surface-variant)',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word'
              }}
            >
              {active?.log}
            </p>
          </M3Card>
        </div>
      </div>
    )
  }

  // 设置子页路由（资料 / 权限 / 账号管理）
  if (userPage === 'profile') return <ProfilePage onBack={() => setUserPage(null)} />
  if (userPage === 'perms') return <PermsPage onBack={() => setUserPage(null)} />
  if (userPage === 'accounts') return <AccountsPage onBack={() => setUserPage(null)} />

  return (
    <div style={{ padding: '4px 24px 24px', maxWidth: '860px' }}>
      <M3TopBar title="设置" mb={16} />

      {/* 用户卡：三行纵向（用户名/徽章/状态），点击进入资料内页 */}
      {current ? (
        <UserCard account={current} onClick={() => setUserPage('profile')} />
      ) : (
        <M3Card padding="16px" style={{ marginBottom: '16px' }}>
          <span style={{ fontSize: '13px', color: 'var(--on-surface-variant)' }}>
            未登录，登录后可管理账号与权限。
          </span>
        </M3Card>
      )}

      {/* 关于应用 */}
      <Section title="关于应用">
        <Row label="应用名称" value={box?.app_name ?? 'Pointers-BOX'} />
        <Row label="应用版本" value={localVersion ? `v${localVersion}` : 'v2.8.0'} />
        <Row label="开发者" value={box?.developer} />
        <Row label="社区 QQ 群" value={box?.community_qq} onClick={() => void openClaim(QQ_GROUP_LINK)} />
        <Row label="通用密钥" value={box?.general_key} />
        <div>
          <div style={{ fontSize: '13px', color: 'var(--on-surface-variant)', marginBottom: '4px' }}>应用简介</div>
          <div style={{ fontSize: '13px', lineHeight: '20px', color: 'var(--on-surface-variant)', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
            {box?.app_introduction || '暂未获取到应用简介'}
          </div>
        </div>
        <Row label="版权声明" value={box?.copyright} />
      </Section>

      {/* 版本日志：卡片内显示最新一条摘要，全部日志进内页分栏查看 */}
      <Section title="版本日志">
        {versionLogs.length === 0 ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '13px', color: 'var(--on-surface-variant)' }}>
              暂无版本日志（离线或服务器尚未配置）
            </span>
            <M3Button size="xs" variant="outlined" leading={<FiRefreshCw size={14} />} onClick={() => void refreshData(true)}>
              刷新
            </M3Button>
          </div>
        ) : (
          <>
            <M3Card variant="filled" shape="sm" padding="12px">
              <span
                style={{
                  display: 'inline-block',
                  padding: '0 10px',
                  height: '24px',
                  lineHeight: '24px',
                  borderRadius: '999px',
                  background: 'var(--secondary-container)',
                  color: 'var(--on-secondary-container)',
                  fontSize: '12px',
                  fontWeight: 600,
                  marginBottom: '8px'
                }}
              >
                最新 · {versionLogs[0]?.version}
              </span>
              <p
                style={{
                  margin: 0,
                  fontSize: '13px',
                  lineHeight: '20px',
                  color: 'var(--on-surface-variant)',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word'
                }}
              >
                {versionLogs[0]?.log}
              </p>
            </M3Card>
            <M3Button
              size="xs"
              variant="tonal"
              ariaLabel="查看全部版本日志"
              onClick={() => {
                setLogIndex(0)
                setLogPage(true)
              }}
              style={{ alignSelf: 'flex-start' }}
            >
              查看全部 {versionLogs.length} 条
            </M3Button>
          </>
        )}
      </Section>

      {/* 主题 */}
      <Section title="主题">
        <ThemeSectionInner />
      </Section>

      {/* 检查更新 */}
      <Section title="更新检查">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '13px', color: 'var(--on-surface-variant)', whiteSpace: 'nowrap' }}>更新模式</span>
            <select
              className="m3-select"
              aria-label="更新模式"
              value={updateType}
              onChange={(e) => {
                const next = e.target.value as UpdateType
                setUpdateType(next)
                setResult(null)
                void useDownloadStore.getState().saveConfig({ updateType: next })
              }}
              style={{ minWidth: '180px' }}
            >
              <option value="stable">稳定版</option>
              <option value="test">测试版</option>
            </select>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <M3Switch
              checked={autoCheck}
              ariaLabel="自动检测更新"
              onChange={(v) => {
                setAutoCheck(v)
                void useDownloadStore.getState().saveConfig({ autoCheckUpdate: v })
              }}
            />
            <span style={{ fontSize: '13px', color: 'var(--on-surface-variant)' }}>自动检测更新</span>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '13px', color: 'var(--on-surface-variant)' }}>
            当前版本：{result?.current ? `v${result.current}` : localVersion ? `v${localVersion}` : 'v2.8.0'}
          </span>
          <M3Button size="s" variant="filled" leading={<FiRefreshCw size={15} />} disabled={checking} onClick={() => void onCheck()}>
            {checking ? '检查中…' : '检查更新'}
          </M3Button>
        </div>
        <M3Button size="s" variant="outlined" onClick={openNetdiskUpdate} style={{ alignSelf: 'flex-start' }}>
          网盘更新
        </M3Button>
        {result && !result.error && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ fontSize: '13px', color: 'var(--on-surface)' }}>
              最新版本：
              <span style={{ fontWeight: 700 }}>{result.latest ?? '未知'}</span>
              {result.hasUpdate ? (
                <span style={{ color: 'var(--primary)', marginLeft: '8px' }}>（发现新版本）</span>
              ) : (
                <span style={{ color: 'var(--on-surface-variant)', marginLeft: '8px' }}>（已是最新）</span>
              )}
            </div>
            {result.releaseNotes && (
              <p
                style={{
                  margin: 0,
                  fontSize: '12px',
                  lineHeight: '18px',
                  color: 'var(--on-surface-variant)',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word'
                }}
              >
                {result.releaseNotes}
              </p>
            )}
            {result.hasUpdate && !downloaded && (
              <M3Button
                size="s"
                variant="filled"
                leading={<FiDownload size={15} />}
                disabled={downloading}
                onClick={() => void onDownload()}
                style={{ alignSelf: 'flex-start' }}
              >
                {downloading ? '下载中…' : '下载更新'}
              </M3Button>
            )}
            {downloading && <M3Progress value={updatePercent} ariaLabel="更新包下载进度" />}
            {downloaded && (
              <M3Button
                size="s"
                variant="filled"
                onClick={() => void backend.installUpdate()}
                style={{ alignSelf: 'flex-start' }}
              >
                重启并安装更新
              </M3Button>
            )}
          </div>
        )}
        {result?.error && (
          <span style={{ fontSize: '13px', color: 'var(--error)' }}>检查更新失败：{result.error}</span>
        )}
      </Section>

      {/* 账号管理入口 */}
      <Section title="账号管理">
        <button type="button" style={ENTRY_ROW} onClick={() => setUserPage('accounts')}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '13px', color: 'var(--primary)', fontWeight: 600 }}>账号管理</div>
            <div style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>多账号切换 / 删除 / 修改密保问题 / 账号找回</div>
          </div>
          <span style={{ fontSize: '13px', color: 'var(--on-surface-variant)', flexShrink: 0 }}>进入管理 ›</span>
        </button>
      </Section>

      {/* 下载设置（v2.8.2：安卓也可选下载目录——系统文件夹选择器 SAF tree） */}
      <Section title="下载设置">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
            <FiFolder size={16} color="var(--primary)" />
            <span
              title={config?.downloadDir ?? ''}
              style={{
                fontSize: '13px',
                lineHeight: '18px',
                color: 'var(--on-surface)',
                whiteSpace: 'normal',
                wordBreak: 'break-all'
              }}
            >
              {config?.downloadDir ?? '加载中…'}
            </span>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <M3Button
              size="xs"
              variant="outlined"
              onClick={async () => {
                const dir = await chooseDir()
                if (dir) toast({ title: '下载目录已保存', status: 'success', duration: 2000, position: 'top' })
              }}
            >
              更改路径
            </M3Button>
            {platform === 'android' && config?.downloadDir && config.downloadDir !== DEFAULT_ANDROID_DOWNLOAD_DIR && (
              <M3Button
                size="xs"
                variant="text"
                onClick={async () => {
                  const dir = await backend.resetDownloadDir()
                  if (dir) {
                    await useDownloadStore.getState().loadConfig()
                    toast({ title: '已恢复默认下载目录', status: 'success', duration: 2000, position: 'top' })
                  }
                }}
              >
                恢复默认
              </M3Button>
            )}
          </div>
        </div>
        {platform !== 'android' && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '13px', color: 'var(--on-surface)' }}>
              保留下载历史
              <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)', marginLeft: '8px' }}>
                （默认关闭；开启后记录已完成的下载任务）
              </span>
            </span>
            <M3Switch checked={keepHistory} ariaLabel="保留下载历史" onChange={() => void onToggleHistory()} />
          </div>
        )}
        <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>
          {platform === 'android'
            ? '默认保存到系统「下载」目录；点「更改路径」可选择任意文件夹（文件管理里可见）'
            : '路径保存至本地配置，下次启动自动读取'}
        </span>
      </Section>

      {/* 主页布局 */}
      <Section title="主页布局">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '13px', color: 'var(--on-surface)' }}>
            卡片布局
            <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)', marginLeft: '8px' }}>
              （堆叠=全部叠起不分层；紧凑=每行 2 个；宽展=每行 1 个）
            </span>
          </span>
          <select
            className="m3-select"
            aria-label="主页卡片布局"
            value={config?.homeLayout ?? 'compact'}
            onChange={(e) => void useDownloadStore.getState().saveConfig({ homeLayout: e.target.value as HomeLayout })}
            style={{ minWidth: '140px' }}
          >
            <option value="stacked">堆叠</option>
            <option value="compact">紧凑</option>
            <option value="wide">宽展</option>
          </select>
        </div>
      </Section>

      {/* 配置导出/导入 */}
      <Section title="配置管理">
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <M3Button size="s" variant="outlined" leading={<FiSave size={15} />} onClick={() => void onExportConfig()}>
            导出配置
          </M3Button>
          <M3Button size="s" variant="outlined" leading={<FiUploadCloud size={15} />} onClick={() => void onImportConfig()}>
            导入配置
          </M3Button>
        </div>
        <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>
          导出内容：主题外观 / 强调色 / 下载路径 / 浏览器偏好 / 收藏 / 下载历史开关
        </span>
      </Section>

      {/* 浏览器设置 */}
      <Section title="浏览器设置">
        {platform === 'android' ? (
          <>
            <span style={{ fontSize: '13px', color: 'var(--on-surface)' }}>Android 端打开链接的方式</span>
            <select
              className="m3-select"
              aria-label="Android 端打开链接的方式"
              value={config?.androidBrowser === 'system' ? 'system' : 'builtin'}
              onChange={(e) =>
                void useDownloadStore
                  .getState()
                  .saveConfig({ androidBrowser: e.target.value === 'system' ? 'system' : 'builtin' })
              }
              style={{ maxWidth: '280px' }}
            >
              <option value="builtin">内置浏览器（可直接下载）</option>
              <option value="system">系统浏览器</option>
            </select>
            <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>
              内置浏览器支持资源领取与文件下载（下载进度在「下载」页显示）；系统浏览器适合交给更成熟的浏览器处理
            </span>
          </>
        ) : (
          <span style={{ fontSize: '13px', color: 'var(--on-surface)' }}>
            桌面端使用内置浏览器；后台标签闲置可自动休眠以释放内存。
          </span>
        )}
        {platform !== 'android' && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginTop: '4px' }}>
            <span style={{ fontSize: '13px', color: 'var(--on-surface)' }}>
              后台标签自动休眠
              <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)', marginLeft: '8px' }}>
                （释放闲置标签内存；切换回来时自动重新加载）
              </span>
            </span>
            <select
              className="m3-select"
              aria-label="后台标签自动休眠"
              value={String(config?.tabSleepMinutes ?? 5)}
              onChange={(e) =>
                void useDownloadStore.getState().saveConfig({ tabSleepMinutes: Number(e.target.value) })
              }
              style={{ minWidth: '140px' }}
            >
              <option value="0">永不</option>
              <option value="2">2 分钟</option>
              <option value="5">5 分钟</option>
              <option value="15">15 分钟</option>
            </select>
          </div>
        )}
      </Section>

      {/* 权限入口 */}
      <Section title="权限">
        <button type="button" style={ENTRY_ROW} onClick={() => setUserPage('perms')}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '13px', color: 'var(--primary)', fontWeight: 600 }}>查看与激活权限</div>
            <div style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>
              开发者模式 / Alpha / VIP / Beta（徽章、有效期、激活）
            </div>
          </div>
          <span style={{ fontSize: '13px', color: 'var(--on-surface-variant)', flexShrink: 0 }}>进入权限 ›</span>
        </button>
      </Section>
    </div>
  )
}
