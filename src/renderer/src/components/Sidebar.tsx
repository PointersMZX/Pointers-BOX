// M3E 导航轨（v2.8.0，桌面端左侧导航；设计参考 m3e-canvas navigation rail）：
// 96px 宽 surfaceContainerLow 轨；每项 = 56×32 secondaryContainer 指示胶囊（图标）+ 12px 标签；
// 选中项指示件用 framer-motion layoutId 在项间滑动。
import { motion } from 'framer-motion'
import { FiBookOpen, FiDownload, FiGlobe, FiHome, FiLink, FiSettings } from 'react-icons/fi'
import type { IconType } from 'react-icons'
import { visiblePages } from '../../../shared/platformPages'
import type { Page } from '../../../shared/routes'
import { useUiStore } from '../store/uiStore'
import logoUrl from '../assets/logo.png'

const NAV_ITEMS: Record<Page, { label: string; icon: IconType }> = {
  home: { label: '首页', icon: FiHome },
  library: { label: '资源', icon: FiBookOpen },
  links: { label: '链接', icon: FiLink },
  browser: { label: '浏览器', icon: FiGlobe },
  downloads: { label: '下载', icon: FiDownload },
  settings: { label: '设置', icon: FiSettings }
}

export default function Sidebar() {
  const page = useUiStore((s) => s.page)
  const platform = useUiStore((s) => s.platform)
  const setPage = useUiStore((s) => s.setPage)

  return (
    <nav id="pbox-sidebar" className="m3-rail" aria-label="主导航">
      {/* 品牌标：产品 Logo（resources/icons 派生） */}
      <img
        src={logoUrl}
        alt="Pointers-BOX"
        title="Pointers-BOX"
        width={40}
        height={40}
        draggable={false}
        style={{
          display: 'block',
          width: 40,
          height: 40,
          borderRadius: 12,
          boxShadow: 'var(--elev-1)',
          marginBottom: 8,
          flexShrink: 0
        }}
      />
      {visiblePages(platform).map((p) => {
        const item = NAV_ITEMS[p]
        const active = page === p
        return (
          <button
            key={p}
            type="button"
            className="m3-rail-item"
            aria-current={active ? 'page' : undefined}
            title={item.label}
            onClick={() => setPage(p)}
          >
            <span className="m3-rail-ind" style={{ position: 'relative' }}>
              {active && (
                <motion.span
                  layoutId="m3-rail-indicator"
                  aria-hidden
                  style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: 16,
                    background: 'var(--secondary-container)'
                  }}
                  transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                />
              )}
              <item.icon
                size={22}
                strokeWidth={active ? 2.3 : 1.8}
                style={{ position: 'relative', zIndex: 1 }}
              />
            </span>
            <span className="m3-rail-label">{item.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
