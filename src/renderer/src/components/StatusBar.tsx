// M3E 状态栏（v2.8.0）：底部 28px 细条（surfaceContainer + 顶发丝边）；
// 左侧网络状态点 + 文案 + 离线模式芯片，右侧应用版本与平台标识。
import { useEffect, useState } from 'react'
import { useDataStore } from '../store/dataStore'
import { backend } from '../platform'
import { useUiStore } from '../store/uiStore'

export default function StatusBar() {
  const platform = useUiStore((s) => s.platform)
  const offline = useDataStore((s) => s.offline)
  const [appVersion, setAppVersion] = useState('')

  useEffect(() => {
    backend.getAppVersion().then(setAppVersion).catch(() => {})
  }, [])
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine)

  useEffect(() => {
    const goOnline = (): void => setOnline(true)
    const goOffline = (): void => setOnline(false)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])

  return (
    <footer
      style={{
        height: '28px',
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 12px',
        background: 'var(--surface-container)',
        borderTop: '1px solid var(--outline-variant)',
        fontSize: '11px',
        lineHeight: '16px',
        color: 'var(--on-surface-variant)',
        position: 'relative',
        zIndex: 1
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span
          aria-hidden
          style={{
            width: '8px',
            height: '8px',
            borderRadius: '999px',
            background: online ? 'var(--primary)' : 'var(--error)',
            flexShrink: 0
          }}
        />
        <span>{online ? '网络正常' : '网络离线'}</span>
        {offline && (
          <span
            style={{
              padding: '0 8px',
              borderRadius: '999px',
              background: 'var(--tertiary-container)',
              color: 'var(--on-tertiary-container)',
              fontWeight: 600,
              fontSize: '10px',
              lineHeight: '16px'
            }}
          >
            离线模式
          </span>
        )}
      </div>
      <span>
        Pointers-BOX {appVersion ? `v${appVersion}` : 'v2.8.0'}
        {platform === 'android' ? ' · Android' : platform === 'harmony' ? ' · 鸿蒙 PC' : ''}
      </span>
    </footer>
  )
}
