// 设置 → 权限子页（v2.7.0，规范 §8.7）：
// 当前状态徽章预览 + 各权限行（同激活面板）+ dev 可手动关闭。
// VIP 行：未激活时「对照名单」，命中后「已在 VIP 名单」。
import { Box, Button, Flex, Heading, Text, useToast } from '@chakra-ui/react'
import { FiArrowLeft } from 'react-icons/fi'
import { useAccountStore } from '../../store/accountStore'
import PermsPanel from './PermsPanel'
import { BadgeRow } from './Badge'

export default function PermsPage({ onBack }: { onBack: () => void }) {
  const current = useAccountStore((s) => s.current)
  const setDevMode = useAccountStore((s) => s.setDevMode)
  const badges = useAccountStore((s) => s.badges())
  const toast = useToast()

  const devLive = !!current?.perms.dev

  const closeDev = (): void => {
    setDevMode(false)
    toast({ title: '开发者模式已关闭', status: 'info', duration: 2000, position: 'top' })
  }

  if (!current) {
    return (
      <Box p={6} maxW="820px">
        <Flex align="center" gap={3} mb={5}>
          <Button size="sm" leftIcon={<FiArrowLeft />} variant="outline" borderColor="pborder" color="ptext" onClick={onBack}>返回设置</Button>
          <Heading size="md" color="ptext">权限</Heading>
        </Flex>
        <Text color="ptextmuted">未登录，登录后可查看与激活权限。</Text>
      </Box>
    )
  }

  return (
    <Box p={6} maxW="820px">
      <Flex align="center" gap={3} mb={5}>
        <Button size="sm" leftIcon={<FiArrowLeft />} variant="outline" borderColor="pborder" color="ptext" onClick={onBack}>返回设置</Button>
        <Heading size="md" color="ptext">权限</Heading>
      </Flex>

      <Flex align="center" gap={2} mb={4}>
        <Text fontSize="sm" color="pprimary" fontWeight={600}>当前状态</Text>
        <BadgeRow labels={badges} />
        {badges.length === 0 && <Text fontSize="xs" color="ptextmuted">暂无权限</Text>}
      </Flex>

      <PermsPanel account={current} />

      {devLive && (
        <Flex align="center" justify="space-between" mt={4} p={4} borderRadius="var(--shape-md)" border="1px solid var(--outline-variant)" bg="var(--surface-high)">
          <Text fontSize="sm" color="ptextmuted">开发者模式（Root）已激活，可手动关闭</Text>
          <Button size="sm" variant="outline" borderColor="pborder" color="red.300" onClick={closeDev}>关闭开发者模式</Button>
        </Flex>
      )}
    </Box>
  )
}
