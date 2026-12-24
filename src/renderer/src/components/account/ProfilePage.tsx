// 资料内页（v2.7.0，规范 §8.6）：用户名 / 头像（字母+颜色）/ 签名；「撤回 / 保存」两按钮。
// 输入即时反映到界面但不落盘；「保存」才写回当前账号（updateProfile），「撤回」回到快照。
import { Box, Button, Flex, Heading, Input, Text, useToast } from '@chakra-ui/react'
import { useState } from 'react'
import { FiArrowLeft } from 'react-icons/fi'
import {
  AVATAR_PRESET_COLORS,
  avatarColorToCss,
  isAvatarColorValid,
  normalizeAvatarLetter,
  type Account
} from '../../../../shared/account'
import { useAccountStore } from '../../store/accountStore'
import { backend } from '../../platform'
import { useUiStore } from '../../store/uiStore'
import Avatar from './Avatar'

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
    <Box p={6} maxW="820px">
      <Flex align="center" gap={3} mb={5}>
        <Button size="sm" leftIcon={<FiArrowLeft />} variant="outline" borderColor="pborder" color="ptext" _hover={{ bg: 'hoverbg' }} onClick={onBack}>
          返回设置
        </Button>
        <Heading size="md" color="ptext">
          个人资料
        </Heading>
      </Flex>

      <Flex align="center" gap={4} mb={5}>
        <Avatar account={draft} size={72} />
        <Box flex="1" minW={0}>
          <Text fontSize="sm" color="pprimary" fontWeight={600} mb={1}>
            头像预览（图片优先，其次字母 + 颜色）
          </Text>
          <Text fontSize="xs" color="ptextmuted">
            字母取 26 字母之一；颜色 = 预设 / R,G,B（各 3 位 000-255）/ #RRGGBB。
          </Text>
        </Box>
      </Flex>

      {/* 图片头像（仅桌面端）：上传本地图片，优先于字母头像显示 */}
      {isDesktop && (
        <Flex align="center" gap={3} wrap="wrap" mb={4}>
          <Text fontSize="sm" color="pprimary">图片头像</Text>
          <Button size="sm" variant="outline" borderColor="pborder" color="pprimary" onClick={() => void pickImage()}>
            {draft.avatar ? '更换图片' : '上传图片头像'}
          </Button>
          {draft.avatar && (
            <Button size="sm" variant="ghost" color="ptextmuted" onClick={() => setDraft({ ...draft, avatar: '' })}>
              移除图片（改用字母头像）
            </Button>
          )}
          <Text fontSize="xs" color="ptextmuted">图片头像优先显示；不选图片则用下方字母头像。</Text>
        </Flex>
      )}

      {/* 头像编辑：字母 */}
      <Flex align="center" justify="space-between" gap={3} wrap="wrap" mb={3}>
        <Text fontSize="sm" color="pprimary">字母</Text>
        <Input size="sm" maxW="90px" value={draft.avatarLetter} maxLength={1}
          onChange={(e) => setDraft({ ...draft, avatarLetter: e.target.value.toUpperCase() })} placeholder="A" />
      </Flex>

      {/* 头像编辑：预设色 */}
      <Flex align="center" gap={2} wrap="wrap" mb={3}>
        <Text fontSize="sm" color="pprimary" mr={1}>预设色</Text>
        {AVATAR_PRESET_COLORS.map((c) => (
          <Box key={c.name} as="button" type="button" title={c.name} w="26px" h="26px" borderRadius="full"
            border={draft.avatarColor === c.name ? '2px solid var(--primary)' : '1px solid var(--outline-variant)'}
            bg={c.value}
            onClick={() => setDraft({ ...draft, avatarColor: c.name })}
          />
        ))}
      </Flex>

      {/* 头像编辑：RGB / 十六进制 */}
      <Flex align="center" gap={3} wrap="wrap" mb={3}>
        <Text fontSize="sm" color="pprimary">自定义颜色</Text>
        <Input size="sm" maxW="120px" value={draft.avatarColor} placeholder="R,G,B 或 #RRGGBB"
          onChange={(e) => setDraft({ ...draft, avatarColor: e.target.value.trim() })} />
        {!colorValid && <Text fontSize="xs" color="var(--error)">颜色格式：预设名 / R,G,B / #RRGGBB</Text>}
        <Box w="26px" h="26px" borderRadius="full" bg={colorCss} border="1px solid var(--outline-variant)" />
      </Flex>

      <Flex align="center" justify="space-between" gap={3} wrap="wrap" mb={3}>
        <Text fontSize="sm" color="pprimary">用户名</Text>
        <Input size="sm" maxW="320px" value={draft.username} maxLength={20} onChange={(e) => setDraft({ ...draft, username: e.target.value })} placeholder="未设置用户名" />
      </Flex>
      <Flex align="center" justify="space-between" gap={3} wrap="wrap" mb={3}>
        <Text fontSize="sm" color="pprimary">个性签名</Text>
        <Input size="sm" maxW="320px" value={draft.signature} onChange={(e) => setDraft({ ...draft, signature: e.target.value })} placeholder="未设置签名" />
      </Flex>

      <Flex gap={3} mt={4}>
        <Button size="sm" variant="outline" borderColor="pborder" color="ptext" onClick={revert}>撤回</Button>
        <Button size="sm" colorScheme="brand" isDisabled={!colorValid && !draft.avatar} onClick={save}>保存</Button>
      </Flex>
    </Box>
  )
}
