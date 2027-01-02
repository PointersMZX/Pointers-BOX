// 链接管理（v2.8.0 M3E 重写）：M3 顶栏（导入/导出/新建）+ 链接列表卡（M3 卡 + 图标按钮）
// + M3 对话框表单 + M3 确认对话框。用户自建分享链接，仅存本地。
import { useToast } from '@chakra-ui/react'
import { useEffect, useState } from 'react'
import {
  FiDownload,
  FiEdit2,
  FiExternalLink,
  FiPlus,
  FiSave,
  FiTrash2,
  FiUploadCloud
} from 'react-icons/fi'
import type { UserLink } from '../../../shared/types'
import EmptyState from '../components/EmptyState'
import M3Button from '../components/m3/M3Button'
import M3Card from '../components/m3/M3Card'
import M3Dialog from '../components/m3/M3Dialog'
import M3IconButton from '../components/m3/M3IconButton'
import M3TextField from '../components/m3/M3TextField'
import M3TopBar from '../components/m3/M3TopBar'
import { useLinksStore } from '../store/linksStore'
import { useUiStore } from '../store/uiStore'

interface LinkForm {
  name: string
  url: string
  remark: string
}

const EMPTY_FORM: LinkForm = { name: '', url: '', remark: '' }

export default function LinksPage() {
  const platform = useUiStore((s) => s.platform)
  const links = useLinksStore((s) => s.links)
  const load = useLinksStore((s) => s.load)
  const save = useLinksStore((s) => s.save)
  const importLinks = useLinksStore((s) => s.importLinks)
  const exportLinks = useLinksStore((s) => s.exportLinks)
  const toast = useToast()

  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState<LinkForm>(EMPTY_FORM)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<UserLink | null>(null)

  useEffect(() => {
    void load()
  }, [load])

  const openForm = (link?: UserLink): void => {
    setEditingId(link?.id ?? null)
    setForm(link ? { name: link.name, url: link.url, remark: link.remark } : EMPTY_FORM)
    setFormOpen(true)
  }

  const saveForm = async (): Promise<void> => {
    const name = form.name.trim()
    const url = form.url.trim()
    if (name === '') {
      toast({ title: '请填写链接名称', status: 'warning', duration: 2500, position: 'top' })
      return
    }
    if (!/^https?:\/\//i.test(url)) {
      toast({
        title: '链接需以 http:// 或 https:// 开头',
        status: 'warning',
        duration: 2500,
        position: 'top'
      })
      return
    }
    const next: UserLink = editingId
      ? {
          ...(links.find((l) => l.id === editingId) as UserLink),
          name,
          url,
          remark: form.remark.trim()
        }
      : {
          id: `ul-${Date.now()}`,
          name,
          url,
          remark: form.remark.trim(),
          createdAt: Date.now()
        }
    const rest = links.filter((l) => l.id !== next.id)
    await save([...rest, next].sort((a, b) => b.createdAt - a.createdAt))
    setFormOpen(false)
    toast({
      title: editingId ? '链接已更新' : '链接已添加',
      status: 'success',
      duration: 2000,
      position: 'top'
    })
  }

  const confirmDelete = async (): Promise<void> => {
    if (!deleteTarget) return
    await save(links.filter((l) => l.id !== deleteTarget.id))
    setDeleteTarget(null)
    toast({ title: '链接已删除', status: 'info', duration: 2000, position: 'top' })
  }

  const onImport = async (): Promise<void> => {
    const result = await importLinks()
    if (result === null) {
      toast({ title: '已取消导入或文件无效', status: 'info', duration: 3000, position: 'top' })
      return
    }
    toast({
      title: `导入完成：新增 ${result.added} 条${result.skipped > 0 ? `（跳过 ${result.skipped} 条重复）` : ''}`,
      status: 'success',
      duration: 3500,
      position: 'top'
    })
  }

  const onExport = async (): Promise<void> => {
    if (links.length === 0) {
      toast({ title: '还没有可导出的链接', status: 'info', duration: 2500, position: 'top' })
      return
    }
    const path = await exportLinks()
    toast({
      title: path ? `已导出：${path}` : '已取消导出',
      status: path ? 'success' : 'info',
      duration: 4000,
      position: 'top'
    })
  }

  const openLink = (url: string): void => {
    void import('../platform').then(({ openClaim }) => openClaim(url))
  }

  return (
    <div style={{ padding: '4px 24px 24px' }}>
      <M3TopBar
        title="我的链接"
        subtitle={`管理从其他渠道（分享站、网盘等）获得的资源链接，仅保存在本机${platform === 'android' ? '；导入/导出暂不支持移动端' : ''}`}
        mb={16}
        actions={
          <>
            {platform === 'desktop' && (
              <>
                <M3Button size="s" variant="outlined" leading={<FiUploadCloud size={15} />} onClick={() => void onImport()}>
                  导入
                </M3Button>
                <M3Button size="s" variant="outlined" leading={<FiDownload size={15} />} onClick={() => void onExport()}>
                  导出
                </M3Button>
              </>
            )}
            <M3Button size="s" variant="filled" leading={<FiPlus size={16} />} onClick={() => openForm()}>
              新建链接
            </M3Button>
          </>
        }
      />

      {links.length === 0 ? (
        <EmptyState
          icon={<FiExternalLink />}
          title="还没有自建链接"
          description="点击右上角「新建链接」保存你从其他渠道获得的资源链接"
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {links.map((link) => (
            <M3Card key={link.id} padding="16px">
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      fontSize: '15px',
                      fontWeight: 600,
                      color: 'var(--on-surface)',
                      whiteSpace: 'normal',
                      wordBreak: 'break-word'
                    }}
                    title={link.name}
                  >
                    {link.name}
                  </div>
                  <button
                    type="button"
                    title={link.url}
                    onClick={() => openLink(link.url)}
                    style={{
                      display: 'block',
                      width: '100%',
                      textAlign: 'left',
                      marginTop: '4px',
                      padding: 0,
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: '12px',
                      lineHeight: '18px',
                      color: 'var(--on-surface-variant)',
                      whiteSpace: 'normal',
                      wordBreak: 'break-all'
                    }}
                  >
                    {link.url}
                  </button>
                  {link.remark !== '' && (
                    <div
                      style={{
                        fontSize: '12px',
                        lineHeight: '18px',
                        color: 'var(--on-surface-variant)',
                        marginTop: '4px',
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word'
                      }}
                    >
                      {link.remark}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}>
                  <M3IconButton
                    ariaLabel={`打开链接：${link.name}`}
                    title="打开链接"
                    icon={<FiExternalLink size={17} />}
                    size="s"
                    onClick={() => openLink(link.url)}
                  />
                  <M3IconButton
                    ariaLabel={`编辑链接：${link.name}`}
                    title="编辑"
                    icon={<FiEdit2 size={17} />}
                    size="s"
                    onClick={() => openForm(link)}
                  />
                  <M3IconButton
                    ariaLabel={`删除链接：${link.name}`}
                    title="删除"
                    icon={<FiTrash2 size={17} />}
                    size="s"
                    onClick={() => setDeleteTarget(link)}
                  />
                </div>
              </div>
            </M3Card>
          ))}
        </div>
      )}

      {/* 新建/编辑弹窗 */}
      <M3Dialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        ariaLabel={editingId ? '编辑链接' : '新建链接'}
        title={editingId ? '编辑链接' : '新建链接'}
        maxW="480px"
        actions={
          <>
            <M3Button size="s" variant="text" onClick={() => setFormOpen(false)}>
              取消
            </M3Button>
            <M3Button size="s" variant="filled" leading={<FiSave size={15} />} onClick={() => void saveForm()}>
              保存
            </M3Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <M3TextField
            label="名称（必填）"
            value={form.name}
            onChange={(v) => setForm((f) => ({ ...f, name: v }))}
            placeholder="例如：某某网盘下载"
            maxLength={100}
          />
          <M3TextField
            label="链接（必填，http/https）"
            value={form.url}
            onChange={(v) => setForm((f) => ({ ...f, url: v }))}
            placeholder="https://…"
            maxLength={2048}
          />
          <M3TextField
            label="备注（可选）"
            value={form.remark}
            onChange={(v) => setForm((f) => ({ ...f, remark: v }))}
            placeholder="提取码、有效期、注意事项等"
            maxLength={500}
          />
        </div>
      </M3Dialog>

      {/* 删除确认 */}
      <M3Dialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        ariaLabel="删除链接"
        title="删除链接"
        maxW="420px"
        actions={
          <>
            <M3Button size="s" variant="text" onClick={() => setDeleteTarget(null)}>
              取消
            </M3Button>
            <M3Button size="s" variant="danger" onClick={() => void confirmDelete()}>
              删除
            </M3Button>
          </>
        }
      >
        <p style={{ margin: 0, fontSize: '14px', lineHeight: '20px', color: 'var(--on-surface-variant)' }}>
          确定删除「{deleteTarget?.name}」？此操作不可恢复。
        </p>
      </M3Dialog>
    </div>
  )
}
