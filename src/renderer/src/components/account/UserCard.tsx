// 设置页用户卡（v2.7.0，规范 §8.6）：入口卡，点击进入资料内页。
// 内容三行纵向：①用户名 ②权限徽章行 ③状态(=签名；无签名→「点击编辑个人资料」)。
// 左侧字母头像。布局约束：三行纵向，避免 4 枚徽章挤掉长用户名。
import { Box, Text } from '@chakra-ui/react'
import { badgeList, type Account } from '../../../../shared/account'
import Avatar from './Avatar'
import { BadgeRow } from './Badge'

export default function UserCard({ account, onClick }: { account: Account; onClick: () => void }) {
  return (
    <Box
      as="button"
      type="button"
      w="100%"
      textAlign="left"
      mb={4}
      px={5}
      py={4}
      className="pbox-glass"
      onClick={onClick}
      _hover={{ transform: 'translateY(-1px)' }}
      transition="transform .18s ease"
    >
      <Box display="flex" gap={3} alignItems="center">
        <Avatar account={account} size={48} />
        <Box minW={0} flex="1" display="flex" flexDirection="column" gap="4px">
          <Text fontWeight="bold" color="ptext" noOfLines={1} whiteSpace="nowrap" overflow="hidden" textOverflow="ellipsis">
            {account.username || account.account}
          </Text>
          <Box display="flex" flexWrap="wrap" gap="4px" alignItems="center">
            <BadgeRow labels={accountBadges(account)} />
          </Box>
          <Text fontSize="xs" color="ptextmuted" noOfLines={1} whiteSpace="nowrap" overflow="hidden" textOverflow="ellipsis">
            {account.signature || '点击编辑个人资料'}
          </Text>
        </Box>
        <Text fontSize="xs" color="ptextmuted" flexShrink={0}>
          编辑资料 ›
        </Text>
      </Box>
    </Box>
  )
}

function accountBadges(a: Account): string[] {
  return badgeList(a)
}
