// 资料内页（v2.8.0 M3E，规范 §8.6）：用户名 / 头像（字母+颜色）/ 签名；「撤回 / 保存」两按钮。
// 输入即时反映到界面但不落盘；「保存」才写回当前账号（updateProfile），「撤回」回到快照。
import { useToast } from '@chakra-ui/react'
import { useState } from 'react'
import {
  AVATAR_PRESET_COLORS,
  avatarColorToCss,
  isAvatarColorValid,
  normalizeAvatarLetter
} from '../../../../shared/account'
import { useAccountStore } from '../../store/accountStore'
import { backend } from '../../platform'
import { useUiStore } from '../../store/uiStore'
import Avatar from './Avatar'
import M3Button from '../m3/M3Button'
import M3Card from '../m3/M3Card'
import M3TextField from '../m3/M3TextField'
import M3TopBar from '../m3/M3TopBar'

const FIELD_ROW: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '12px',
  flexWrap: 'wrap',
  marginBottom: '12px'
}

const FIELD_LABEL: React.CSSProperties = { fontSize: '13px', color: 'var(--primary)', fontWeight: 500 }

export default function ProfilePage({ onBack }: { onBack: () => void }) {
  const current = useAccountStore((s) => s.current)
  const updateProfile = useAccountStore((s) => s.updateProfile)
  const toast = useToast()
  const [draft, setDraft] = useState({
    username: current?.username ?? '',
    signature: current?.signature ?? '',
    avatarLetter: current?.avatarLetter ?? 'A',
    avatarColor: current?.avatarColor ?? '红',
    avatar: current?.avatar ?? ''
  })
  const [snapshot] = useState(draft)

  if (!current) return null

  const colorCss = avatarColorToCss(draft.avatarColor)
  const colorValid = isAvatarColorValid(draft.avatarColor)

  const save = (): void => {
    const username = draft.username.trim() || current.account
    updateProfile({ username, signature: draft.signature, avatarLetter: draft.avatarLetter, avatarColor: draft.avatarColor, avatar: draft.avatar })
    setDraft({ ...draft, username, avatarLetter: normalizeAvatarLetter(draft.avatarLetter) })
    toast({ title: '资料已保存', status: 'success', duration: 2000, position: 'top' })
  }
  const revert = (): void => {
    setDraft(snapshot)
    toast({ title: '已撤回修改', status: 'info', duration: 2000, position: 'top' })
  }

  const isDesktop = useUiStore((s) => s.platform) === 'desktop'
  const pickImage = async (): Promise<void> => {
    const dataUrl = await backend.pickAvatar()
    if (dataUrl) {
      setDraft((d) => ({ ...d, avatar: dataUrl }))
      toast({ title: '已选择图片头像，点「保存」生效', status: 'info', duration: 2000, position: 'top' })
    }
  }

  return (
    <div style={{ paddingBottom: '24px', maxWidth: '820px' }}>
      <M3TopBar title="个人资料" onBack={onBack} backLabel="返回设置" mb={16} />

      <M3Card padding="18px" style={{ marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '4px' }}>
          <Avatar account={draft} size={72} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '13px', color: 'var(--primary)', fontWeight: 600, marginBottom: '4px' }}>
              头像预览（图片优先，其次字母 + 颜色）
            </div>
            <div style={{ fontSize: '12px', color: 'var(--on-surface-variant)', lineHeight: '18px' }}>
              字母取 26 字母之一；颜色 = 预设 / R,G,B（各 3 位 000-255）/ #RRGGBB。
            </div>
          </div>
        </div>
      </M3Card>

      {/* 图片头像（仅桌面端）：上传本地图片，优先于字母头像显示 */}
      {isDesktop && (
        <M3Card padding="16px" style={{ marginBottom: '12px' }}>
          <div style={FIELD_ROW}>
            <span style={FIELD_LABEL}>图片头像</span>
            <M3Button size="xs" variant="outlined" onClick={() => void pickImage()}>
              {draft.avatar ? '更换图片' : '上传图片头像'}
            </M3Button>
            {draft.avatar && (
              <M3Button size="xs" variant="text" onClick={() => setDraft({ ...draft, avatar: '' })}>
                移除图片（改用字母头像）
              </M3Button>
            )}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>
            图片头像优先显示；不选图片则用下方字母头像。
          </div>
        </M3Card>
      )}

      <M3Card padding="18px">
        {/* 头像编辑：字母 */}
        <div style={FIELD_ROW}>
          <span style={FIELD_LABEL}>字母</span>
          <M3TextField
            size="sm"
            value={draft.avatarLetter}
            onChange={(v) => setDraft({ ...draft, avatarLetter: v.toUpperCase() })}
            maxLength={1}
            placeholder="A"
            ariaLabel="头像字母"
            style={{ width: '96px' }}
          />
        </div>

        {/* 头像编辑：预设色 */}
        <div style={{ ...FIELD_ROW, justifyContent: 'flex-start' }}>
          <span style={{ ...FIELD_LABEL, marginRight: '4px' }}>预设色</span>
          {AVATAR_PRESET_COLORS.map((c) => (
            <button
              key={c.name}
              type="button"
              title={c.name}
              aria-label={`头像颜色 ${c.name}`}
              aria-pressed={draft.avatarColor === c.name}
              onClick={() => setDraft({ ...draft, avatarColor: c.name })}
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '999px',
                border: draft.avatarColor === c.name ? '2px solid var(--primary)' : '1px solid var(--outline-variant)',
                background: c.value,
                cursor: 'pointer'
              }}
            />
          ))}
        </div>

        {/* 头像编辑：RGB / 十六进制 */}
        <div style={FIELD_ROW}>
          <span style={FIELD_LABEL}>自定义颜色</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <M3TextField
              size="sm"
              value={draft.avatarColor}
              onChange={(v) => setDraft({ ...draft, avatarColor: v.trim() })}
              placeholder="R,G,B 或 #RRGGBB"
              ariaLabel="自定义头像颜色"
              error={!colorValid}
              style={{ width: '150px' }}
            />
            <span
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '999px',
                background: colorCss,
                border: '1px solid var(--outline-variant)',
                flexShrink: 0
              }}
            />
          </div>
        </div>
        {!colorValid && (
          <div style={{ fontSize: '12px', color: 'var(--error)', marginBottom: '12px' }}>
            颜色格式：预设名 / R,G,B / #RRGGBB
          </div>
        )}

        <div style={FIELD_ROW}>
          <span style={FIELD_LABEL}>用户名</span>
          <M3TextField
            size="sm"
            value={draft.username}
            maxLength={20}
            onChange={(v) => setDraft({ ...draft, username: v })}
            placeholder="未设置用户名"
            ariaLabel="用户名"
            style={{ width: '320px', maxWidth: '100%' }}
          />
        </div>
        <div style={FIELD_ROW}>
          <span style={FIELD_LABEL}>个性签名</span>
          <M3TextField
            size="sm"
            value={draft.signature}
            onChange={(v) => setDraft({ ...draft, signature: v })}
            placeholder="未设置签名"
            ariaLabel="个性签名"
            style={{ width: '320px', maxWidth: '100%' }}
          />
        </div>

        <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
          <M3Button size="s" variant="outlined" onClick={revert}>
            撤回
          </M3Button>
          <M3Button size="s" variant="filled" disabled={!colorValid && !draft.avatar} onClick={save}>
            保存
          </M3Button>
        </div>
      </M3Card>
    </div>
  )
}
