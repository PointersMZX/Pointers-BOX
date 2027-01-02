// 首启引导（v2.8.0 M3E）：M3 对话框式引导——每步只调一项，点「下一步」推进，
// 右上角随时可跳过；所有改动即时写入配置（与设置页同源）。
import { motion } from 'framer-motion'
import { useState } from 'react'
import { ACCENT_PRESETS } from '../../../shared/theme'
import { backend } from '../platform'
import { useDownloadStore } from '../store/downloadStore'
import { useThemeStore } from '../store/themeStore'
import M3Button from './m3/M3Button'
import M3Card from './m3/M3Card'
import M3Dialog from './m3/M3Dialog'
import M3Switch from './m3/M3Switch'
import M3TextField from './m3/M3TextField'
import { ThemePreview } from '../pages/SettingsPage'

export default function Onboarding({ onDone }: { onDone: () => void }) {
  const isAndroid = backend.platform === 'android'
  // 步骤：welcome, appearance, accent, downloadDir(桌面), browser(Android), history, done
  const steps = ['welcome', 'appearance', 'accent', ...(isAndroid ? [] : ['downloadDir']), ...(isAndroid ? ['browser'] : []), 'history', 'done'] as string[]
  const [index, setIndex] = useState(0)
  const step = steps[index]!
  const total = steps.length

  const finish = (): void => {
    void backend.setConfig({ onboarded: true })
    onDone()
  }
  const next = (): void => (index + 1 >= total ? finish() : setIndex(index + 1))
  const prev = (): void => setIndex(Math.max(0, index - 1))

  return (
    <M3Dialog
      open
      onClose={finish}
      closeOnOverlay={false}
      zIndex={1600}
      maxW="480px"
      ariaLabel="首启引导"
      bodyPadding="8px 26px 8px"
      headerExtra={
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginLeft: 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {steps.map((_, i) => (
              <span
                key={i}
                style={{
                  width: i === index ? '18px' : '6px',
                  height: '6px',
                  borderRadius: '999px',
                  background: i === index ? 'var(--primary)' : 'var(--surface-container-highest)',
                  transition: 'width .2s var(--ease-emphasized), background-color .2s ease'
                }}
              />
            ))}
          </div>
          <M3Button size="xs" variant="text" onClick={finish}>
            跳过引导
          </M3Button>
        </div>
      }
      actions={
        <div style={{ display: 'flex', width: '100%', alignItems: 'center', justifyContent: 'space-between' }}>
          <M3Button size="s" variant="text" disabled={index === 0} onClick={prev}>
            上一步
          </M3Button>
          <M3Button size="s" variant="filled" ariaLabel={index + 1 >= total ? '完成首启引导' : '下一步'} onClick={next}>
            {index + 1 >= total ? '开始使用' : '下一步'}
          </M3Button>
        </div>
      }
    >
      <motion.div
        key={step}
        initial={{ opacity: 0, x: 26 }}
        animate={{ opacity: 1, x: 0, transition: { duration: 0.24, ease: [0.05, 0.7, 0.1, 1] } }}
      >
        {step === 'welcome' && (
          <StepText title="欢迎使用 Pointers-BOX" hint="用 1 分钟把常用的几项设置调好，之后随时可以在「设置」里改。" />
        )}
        {step === 'appearance' && <StepAppearance />}
        {step === 'accent' && <StepAccent />}
        {step === 'downloadDir' && <StepDownloadDir />}
        {step === 'browser' && <StepBrowser />}
        {step === 'history' && <StepHistory />}
        {step === 'done' && (
          <StepText title="一切就绪" hint="所有设置都可以在「设置」页随时调整。" />
        )}
      </motion.div>
    </M3Dialog>
  )
}

/* ── 各步骤 ────────────────────────────────────────────── */

function StepText({ title, hint }: { title: string; hint: string }): React.JSX.Element {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '16px', paddingBottom: '16px' }}>
      <span style={{ fontSize: '24px', lineHeight: '32px', fontWeight: 600, color: 'var(--on-surface)' }}>{title}</span>
      <span style={{ fontSize: '14px', lineHeight: 1.8, color: 'var(--on-surface-variant)' }}>{hint}</span>
    </div>
  )
}

function StepTitle({ title, hint }: { title: string; hint: string }): React.JSX.Element {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', paddingTop: '12px', marginBottom: '16px' }}>
      <span style={{ fontSize: '18px', lineHeight: '24px', fontWeight: 600, color: 'var(--on-surface)' }}>{title}</span>
      <span style={{ fontSize: '12px', lineHeight: '16px', color: 'var(--on-surface-variant)' }}>{hint}</span>
    </div>
  )
}

function StepAppearance(): React.JSX.Element {
  const themeKey = useThemeStore((s) => s.themeKey)
  const setAppearance = useThemeStore((s) => s.setAppearance)
  return (
    <div>
      <StepTitle title="外观" hint="深浅双色；M3E 色调面自动适配" />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        {(['dark', 'light'] as const).map((k) => {
          const active = themeKey === k
          return (
            <M3Card
              key={k}
              onClick={() => setAppearance(k)}
              ariaLabel={k === 'dark' ? '深色主题' : '浅色主题'}
              variant={active ? 'outlined' : 'elevated'}
              padding="10px"
              style={{
                border: active ? '2px solid var(--primary)' : undefined,
                textAlign: 'left'
              }}
            >
              <ThemePreview themeKey={k} />
              <span style={{ fontSize: '14px', fontWeight: active ? 700 : 400, color: 'var(--on-surface)' }}>
                {k === 'dark' ? '深色' : '浅色'}
              </span>
            </M3Card>
          )
        })}
      </div>
    </div>
  )
}

function StepAccent(): React.JSX.Element {
  const themeKey = useThemeStore((s) => s.themeKey)
  const accent = useThemeStore((s) => s.accent)
  const setAppearance = useThemeStore((s) => s.setAppearance)
  return (
    <div>
      <StepTitle title="强调色" hint="用于主按钮/进度条/焦点环；可随时在设置里改" />
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
        {ACCENT_PRESETS.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`选择颜色 ${c}`}
            aria-pressed={accent === c}
            onClick={() => setAppearance(themeKey, c)}
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '999px',
              background: c,
              border: accent === c ? '3px solid var(--on-surface)' : '1px solid var(--outline-variant)',
              cursor: 'pointer',
              transition: 'transform .16s var(--ease-emphasized)'
            }}
          />
        ))}
      </div>
    </div>
  )
}

function StepDownloadDir(): React.JSX.Element {
  const config = useDownloadStore((s) => s.config)
  const chooseDir = useDownloadStore((s) => s.chooseDir)
  return (
    <div>
      <StepTitle title="下载路径" hint="资源文件保存的位置；点「选择」改目录并立即保存" />
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: '10px' }}>
        <M3TextField
          value={config?.downloadDir ?? ''}
          onChange={() => {}}
          readOnly
          ariaLabel="下载路径"
          style={{ flex: 1 }}
        />
        <M3Button size="s" variant="outlined" onClick={() => void chooseDir()}>
          选择
        </M3Button>
      </div>
    </div>
  )
}

function StepBrowser(): React.JSX.Element {
  const config = useDownloadStore((s) => s.config)
  const saveConfig = useDownloadStore((s) => s.saveConfig)
  const value = config?.androidBrowser ?? 'builtin'
  const options: { key: 'builtin' | 'system'; label: string; desc: string }[] = [
    { key: 'builtin', label: '内置浏览器（应用内打开）', desc: '支持资源领取与文件下载' },
    { key: 'system', label: '系统浏览器', desc: '交给更成熟的浏览器处理' }
  ]
  return (
    <div>
      <StepTitle title="浏览器偏好" hint="点开外部链接时用哪种浏览器打开" />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {options.map((o) => {
          const active = value === o.key
          return (
            <M3Card
              key={o.key}
              onClick={() => void saveConfig({ androidBrowser: o.key })}
              ariaLabel={o.label}
              variant={active ? 'outlined' : 'elevated'}
              padding="12px 14px"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                border: active ? '2px solid var(--primary)' : undefined
              }}
            >
              <span
                aria-hidden
                style={{
                  width: '20px',
                  height: '20px',
                  borderRadius: '999px',
                  border: '2px solid var(--outline)',
                  background: active ? 'var(--primary)' : 'transparent',
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0
                }}
              >
                {active && <span style={{ width: '8px', height: '8px', borderRadius: '999px', background: 'var(--on-primary)' }} />}
              </span>
              <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--on-surface)' }}>{o.label}</span>
                <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>{o.desc}</span>
              </span>
            </M3Card>
          )
        })}
      </div>
    </div>
  )
}

function StepHistory(): React.JSX.Element {
  const config = useDownloadStore((s) => s.config)
  const saveConfig = useDownloadStore((s) => s.saveConfig)
  const value = config?.keepDownloadHistory ?? false
  return (
    <div>
      <StepTitle title="下载历史" hint="开启后记录已完成的下载任务（默认关闭）" />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: '14px', color: 'var(--on-surface)' }}>保留下载历史</span>
        <M3Switch
          checked={value}
          onChange={(v) => void saveConfig({ keepDownloadHistory: v })}
          ariaLabel="保留下载历史"
        />
      </div>
    </div>
  )
}
