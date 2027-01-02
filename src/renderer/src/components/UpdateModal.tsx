// 发现新版本弹窗（v2.8.0 M3E）：M3 对话框——最新版本号 + 版本更新日志 + 立即更新/暂不更新；
// 触发强制更新（版本跨度≥2）时「暂不更新」改为「开发者测试」（验证开发者身份后可跳过）。
import { FiDownload, FiLock, FiRefreshCw } from 'react-icons/fi'
import type { UpdatePromptResult } from '../store/updatePromptStore'
import M3Button from './m3/M3Button'
import M3Dialog from './m3/M3Dialog'

interface Props {
  result: UpdatePromptResult | null
  /** apply=立即更新；skip=暂不更新；devtest=开发者测试（仅强制更新时可用） */
  onUpdate: (action: 'apply' | 'skip' | 'devtest') => void
}

export default function UpdateModal({ result, onUpdate }: Props) {
  const show = !!result && result.hasUpdate
  const forced = result?.forced === true
  return (
    <M3Dialog
      open={show}
      onClose={() => {
        if (!forced) onUpdate('skip')
      }}
      closeOnOverlay={!forced}
      ariaLabel="新版本提示"
      title={
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          发现新版本
          {forced && (
            <span
              style={{
                padding: '0 10px',
                height: '24px',
                lineHeight: '24px',
                borderRadius: '999px',
                background: 'var(--error-container)',
                color: 'var(--on-error-container)',
                fontSize: '12px',
                fontWeight: 600
              }}
            >
              强制更新
            </span>
          )}
        </span>
      }
      icon={<FiRefreshCw size={20} color="var(--primary)" />}
      maxW="560px"
      actions={
        <>
          {forced ? (
            <M3Button
              size="s"
              variant="outlined"
              leading={<FiLock size={14} />}
              onClick={() => onUpdate('devtest')}
            >
              开发者测试
            </M3Button>
          ) : (
            <M3Button size="s" variant="text" onClick={() => onUpdate('skip')}>
              暂不更新
            </M3Button>
          )}
          <M3Button size="s" variant="filled" leading={<FiDownload size={16} />} onClick={() => onUpdate('apply')}>
            立即更新
          </M3Button>
        </>
      }
    >
      {result && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              flexWrap: 'wrap',
              padding: '12px 14px',
              borderRadius: 'var(--shape-md)',
              background: 'var(--surface-container-highest)'
            }}
          >
            <FiRefreshCw size={16} color="var(--primary)" />
            <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--on-surface)' }}>最新版本：</span>
            <span
              style={{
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
              {result.latest ?? '未知'}
            </span>
            <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>
              对比当前 v{result.current}
            </span>
          </div>
          {result.releaseNotes ? (
            <p
              style={{
                margin: 0,
                fontSize: '14px',
                lineHeight: 1.8,
                color: 'var(--on-surface)',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word'
              }}
            >
              {result.releaseNotes}
            </p>
          ) : (
            <p style={{ margin: 0, fontSize: '14px', color: 'var(--on-surface-variant)' }}>
              暂无更新日志，可打开下载渠道查看完整说明。
            </p>
          )}
          {forced && (
            <p style={{ margin: 0, fontSize: '12px', lineHeight: '18px', color: 'var(--on-surface-variant)' }}>
              版本跨度已达 2 个版本级以上，需要更新后才能继续使用；开发者可通过「开发者测试」验证身份后跳过。
            </p>
          )}
        </div>
      )}
    </M3Dialog>
  )
}
