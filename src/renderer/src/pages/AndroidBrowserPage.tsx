// 安卓端浏览器（v2.8.0 M3E 重写）：
// 内置（默认）= 原生 InAppBrowserActivity（WebView+下载接管+上传/弹窗/新窗口适配）；
// 系统 = ACTION_VIEW。设置页可切换；重置会话清空内嵌浏览器的 Cookie。
import { useToast } from '@chakra-ui/react'
import { FiExternalLink, FiGlobe, FiShield } from 'react-icons/fi'
import { useState } from 'react'
import { DEFAULT_START_URL, normalizeAddressInput } from '../../../shared/browser'
import { backend } from '../platform'
import { androidOpenExternal } from '../platform/capacitor'
import { useBrowserStore, getActiveTab } from '../store/browserStore'
import { useDownloadStore } from '../store/downloadStore'
import { useUiStore } from '../store/uiStore'
import M3Button from '../components/m3/M3Button'
import M3Card from '../components/m3/M3Card'
import M3SearchBar from '../components/m3/M3SearchBar'

export default function AndroidBrowserPage() {
  const storeUrl = useBrowserStore((s) => getActiveTab(s).url)
  const setStoreUrl = useBrowserStore((s) => s.navigateTo)
  const config = useDownloadStore((s) => s.config)
  const toast = useToast()
  const uiPlatform = useUiStore((s) => s.platform)
  const builtin = (config?.androidBrowser ?? 'builtin') !== 'system'
  const [address, setAddress] = useState(storeUrl)
  const [opening, setOpening] = useState(false)

  const targetUrl = (mode: 'current' | 'start'): string =>
    normalizeAddressInput(mode === 'start' ? DEFAULT_START_URL : address)

  const openBuiltin = async (mode: 'current' | 'start'): Promise<void> => {
    const url = targetUrl(mode)
    if (mode === 'current') setAddress(url)
    setStoreUrl(url)
    setOpening(true)
    try {
      await backend.openClaim(url)
    } finally {
      setOpening(false)
    }
  }

  const openSystem = async (mode: 'current' | 'start'): Promise<void> => {
    const url = targetUrl(mode)
    if (mode === 'current') setAddress(url)
    setStoreUrl(url)
    setOpening(true)
    if (uiPlatform === 'harmony') {
      window.open(url, '_blank')
      setOpening(false)
      return
    }
    await androidOpenExternal(url).finally(() => setOpening(false))
  }

  const resetSession = async (): Promise<void> => {
    await backend.resetBrowserSession()
    toast({ title: '会话已重置（登录状态已清空）', status: 'info', duration: 2000, position: 'top' })
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        padding: '24px'
      }}
    >
      <M3Card padding="24px" style={{ width: '100%', maxWidth: '560px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span
            aria-hidden
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '999px',
              background: 'var(--primary-container)',
              color: 'var(--on-primary-container)',
              display: 'grid',
              placeItems: 'center'
            }}
          >
            <FiGlobe size={18} />
          </span>
          <span style={{ fontSize: '20px', lineHeight: '28px', fontWeight: 600, color: 'var(--on-surface)' }}>浏览器</span>
        </div>
        <p style={{ margin: 0, fontSize: '13px', lineHeight: '20px', color: 'var(--on-surface-variant)' }}>
          {builtin
            ? '内置浏览器可直接领取资源并下载文件（支持上传、网页弹窗与"在新窗口打开"）；下载进度在「下载」页实时显示'
            : '资源与页面通过系统浏览器打开；切换回内置浏览器可在「设置 → 浏览器设置」更改'}
        </p>

        <M3SearchBar
          value={address}
          onChange={setAddress}
          placeholder="输入网址"
          ariaLabel="网址"
          onSubmit={() => void (builtin ? openBuiltin('current') : openSystem('current'))}
        />

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
          {builtin ? (
            <M3Button
              size="m"
              variant="filled"
              leading={<FiGlobe size={17} />}
              disabled={opening}
              onClick={() => void openBuiltin('current')}
            >
              打开内置浏览器
            </M3Button>
          ) : (
            <M3Button
              size="m"
              variant="filled"
              leading={<FiExternalLink size={17} />}
              disabled={opening}
              onClick={() => void openSystem('current')}
            >
              用系统浏览器打开
            </M3Button>
          )}
          {builtin && (
            <M3Button
              size="m"
              variant="outlined"
              leading={<FiExternalLink size={17} />}
              disabled={opening}
              onClick={() => void openSystem('current')}
            >
              系统浏览器
            </M3Button>
          )}
          <M3Button
            size="m"
            variant="outlined"
            onClick={() => void (builtin ? openBuiltin('start') : openSystem('start'))}
          >
            回到起始页
          </M3Button>
          {builtin && (
            <M3Button size="m" variant="text" leading={<FiShield size={17} />} onClick={() => void resetSession()}>
              重置会话
            </M3Button>
          )}
        </div>

        <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)', textAlign: 'center' }}>
          起始页：{DEFAULT_START_URL}
        </span>
      </M3Card>
    </div>
  )
}
