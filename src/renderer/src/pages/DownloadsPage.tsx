// 下载管理（v2.8.0 M3E 重写）：M3 顶栏 + 下载路径卡（显示/更改/锁定/打开文件夹）+
// 下载历史卡（设置开启时）+ 进行中任务卡（M3 线性进度 + 图标按钮）。
import { useToast } from '@chakra-ui/react'
import { FiDownload, FiEdit, FiFolder, FiPause, FiPlay, FiX } from 'react-icons/fi'
import { useEffect, useState } from 'react'
import type { DownloadHistoryEntry, DownloadTask } from '../../../shared/types'
import M3Button from '../components/m3/M3Button'
import M3Card from '../components/m3/M3Card'
import M3IconButton from '../components/m3/M3IconButton'
import M3Progress from '../components/m3/M3Progress'
import M3TopBar from '../components/m3/M3TopBar'
import { useDownloadStore } from '../store/downloadStore'
import { useUiStore } from '../store/uiStore'
import { backend } from '../platform'
import { formatBytes, percentOf } from '../utils/format'

function TaskRow({ task, isAndroid }: { task: DownloadTask; isAndroid: boolean }) {
  const percent = percentOf(task.received, task.total)
  const known = task.total > 0
  const pause = useDownloadStore((s) => s.pause)
  const resume = useDownloadStore((s) => s.resume)
  const cancel = useDownloadStore((s) => s.cancel)
  return (
    <M3Card padding="16px">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
          {task.source === 'update' && (
            <span
              style={{
                flexShrink: 0,
                padding: '0 8px',
                height: '22px',
                lineHeight: '22px',
                borderRadius: '999px',
                background: 'var(--primary-container)',
                color: 'var(--on-primary-container)',
                fontSize: '11px',
                fontWeight: 600
              }}
            >
              更新包
            </span>
          )}
          <span
            style={{
              fontSize: '14px',
              fontWeight: 600,
              color: 'var(--on-surface)',
              whiteSpace: 'normal',
              wordBreak: 'break-all'
            }}
            title={task.filename}
          >
            {task.filename}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
          <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)', whiteSpace: 'nowrap' }}>
            {known ? `${formatBytes(task.received)} / ${formatBytes(task.total)}` : formatBytes(task.received)}
            {task.bytesPerSecond > 0 && !task.paused ? ` · ${formatBytes(task.bytesPerSecond)}/s` : ''}
          </span>
          {task.source === 'browser' && (
            <>
              {!isAndroid && (
                <M3IconButton
                  ariaLabel={task.paused ? '继续下载' : '暂停下载'}
                  title={task.paused ? '继续下载' : '暂停下载'}
                  icon={task.paused ? <FiPlay size={15} /> : <FiPause size={15} />}
                  size="xs"
                  onClick={() => void (task.paused ? resume(task.id) : pause(task.id))}
                />
              )}
              <M3IconButton
                ariaLabel="取消下载"
                title="取消下载"
                icon={<FiX size={15} />}
                size="xs"
                onClick={() => void cancel(task.id)}
              />
            </>
          )}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <M3Progress
          value={percent}
          height={4}
          color={task.paused ? 'var(--outline)' : 'var(--primary)'}
          ariaLabel={`下载进度：${task.filename}`}
          style={{ flex: 1 }}
        />
        <span style={{ fontSize: '12px', color: 'var(--on-surface-variant)', width: '56px', textAlign: 'right', flexShrink: 0 }}>
          {task.paused ? '已暂停' : `${percent.toFixed(0)}%`}
        </span>
      </div>
    </M3Card>
  )
}

export default function DownloadsPage() {
  const tasks = useDownloadStore((s) => s.tasks)
  const config = useDownloadStore((s) => s.config)
  const loadConfig = useDownloadStore((s) => s.loadConfig)
  const chooseDir = useDownloadStore((s) => s.chooseDir)
  const openFolder = useDownloadStore((s) => s.openFolder)
  const isAndroid = useUiStore((s) => s.platform) === 'android'
  const toast = useToast()

  useEffect(() => {
    void loadConfig()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const hasActive = tasks.length > 0

  const [history, setHistory] = useState<DownloadHistoryEntry[]>([])
  useEffect(() => {
    if (!config?.keepDownloadHistory) return
    void backend.listDownloadHistory().then(setHistory).catch(() => {})
  }, [config?.keepDownloadHistory, tasks])

  const onChangeDir = async (): Promise<void> => {
    if (hasActive) {
      toast({ title: '下载进行中，无法更改下载路径', status: 'warning', duration: 3000, position: 'top' })
      return
    }
    const dir = await chooseDir()
    if (dir) toast({ title: '下载目录已更新', status: 'success', duration: 2000, position: 'top' })
  }

  return (
    <div style={{ padding: '4px 24px 24px', maxWidth: '900px' }}>
      <M3TopBar title="下载管理" mb={16} />

      {/* 下载路径 */}
      <M3Card padding="16px 18px" style={{ marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
            <span
              aria-hidden
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '999px',
                background: 'var(--primary-container)',
                color: 'var(--on-primary-container)',
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0
              }}
            >
              <FiFolder size={18} />
            </span>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--on-surface)' }}>当前下载目录</div>
              <div
                title={config?.downloadDir ?? ''}
                style={{
                  fontSize: '12px',
                  lineHeight: '18px',
                  color: 'var(--on-surface-variant)',
                  whiteSpace: 'normal',
                  wordBreak: 'break-all'
                }}
              >
                {config?.downloadDir ?? '加载中…'}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {!isAndroid && (
              <M3Button
                size="s"
                variant="outlined"
                leading={<FiEdit size={15} />}
                disabled={hasActive}
                onClick={() => void onChangeDir()}
              >
                更改
              </M3Button>
            )}
            <M3Button size="s" variant="tonal" leading={<FiFolder size={15} />} onClick={() => void openFolder()}>
              {isAndroid ? '打开系统下载记录' : '打开文件夹'}
            </M3Button>
          </div>
        </div>
        {!isAndroid && hasActive && (
          <div style={{ fontSize: '12px', color: 'var(--error)', marginTop: '10px' }}>
            有任务正在下载，路径更改已锁定
          </div>
        )}
      </M3Card>

      {/* 下载历史（设置开启时展示；App 内历史仅桌面） */}
      {!isAndroid && config?.keepDownloadHistory && (
        <M3Card padding="16px 18px" style={{ marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--on-surface)' }}>下载历史</span>
              <span
                style={{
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
                {history.length}
              </span>
            </div>
            <M3Button
              size="xs"
              variant="text"
              disabled={history.length === 0}
              onClick={async () => {
                await backend.clearDownloadHistory()
                setHistory([])
                toast({ title: '下载历史已清空', status: 'info', duration: 2000, position: 'top' })
              }}
            >
              清空历史
            </M3Button>
          </div>
          {history.length === 0 ? (
            <div style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>
              暂无历史记录（完成的下载将出现在这里）
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {history.map((h) => (
                <div key={h.id + String(h.completedAt)} style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        fontSize: '13px',
                        fontWeight: 600,
                        color: 'var(--on-surface)',
                        whiteSpace: 'normal',
                        wordBreak: 'break-all'
                      }}
                      title={h.filename}
                    >
                      {h.filename}
                    </div>
                    <div
                      style={{
                        fontSize: '11px',
                        lineHeight: '16px',
                        color: 'var(--on-surface-variant)',
                        whiteSpace: 'normal',
                        wordBreak: 'break-all'
                      }}
                      title={h.path}
                    >
                      {h.path}
                    </div>
                  </div>
                  <span style={{ fontSize: '11px', color: 'var(--on-surface-variant)', flexShrink: 0 }}>
                    {formatBytes(h.total)} · {new Date(h.completedAt).toLocaleString('zh-CN')}
                  </span>
                  <M3Button
                    size="xs"
                    variant="outlined"
                    onClick={async () => {
                      const ok = await backend.openPath(h.path)
                      if (!ok) toast({ title: '无法打开文件位置', status: 'warning', duration: 2000, position: 'top' })
                    }}
                  >
                    打开位置
                  </M3Button>
                </div>
              ))}
            </div>
          )}
        </M3Card>
      )}

      {/* 进行中任务 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {tasks.length > 0 ? (
          tasks.map((t) => <TaskRow key={t.id} task={t} isAndroid={isAndroid} />)
        ) : (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '10px',
              padding: '64px 16px',
              color: 'var(--on-surface-variant)',
              textAlign: 'center'
            }}
          >
            <span
              aria-hidden
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '999px',
                background: 'var(--primary-container)',
                color: 'var(--on-primary-container)',
                display: 'grid',
                placeItems: 'center'
              }}
            >
              <FiDownload size={26} />
            </span>
            <span style={{ fontSize: '18px', fontWeight: 600, color: 'var(--on-surface)' }}>暂无进行中的下载</span>
            <span style={{ fontSize: '13px' }}>
              {isAndroid
                ? '在内置浏览器中触发下载后，任务与进度将显示在这里'
                : '在浏览器中触发下载后，任务将显示在这里'}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
