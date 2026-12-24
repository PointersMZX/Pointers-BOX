// 头像（v2.7.0，规范 §1.6 + 桌面图片头像）：
// - 桌面端可上传图片头像（dataURL）：非空时优先显示图片（圆形裁切）
// - 否则字母头像：彩色底 + 一个字母（默认红色 A）
// - Android/鸿蒙无原生图片选择：统一退回字母头像
import { Box } from '@chakra-ui/react'
import {
  avatarColorToCss,
  AVATAR_DEFAULT_COLOR,
  AVATAR_DEFAULT_LETTER,
  normalizeAvatarLetter,
  type Account
} from '../../../../shared/account'

type AvatarSource = Pick<Account, 'avatarLetter' | 'avatarColor'> & { avatar?: string }

export function avatarOf(a: AvatarSource | null | undefined) {
  const letter = a ? normalizeAvatarLetter(a.avatarLetter) : AVATAR_DEFAULT_LETTER
  const color = a && a.avatarColor ? a.avatarColor : AVATAR_DEFAULT_COLOR
  return { letter, css: avatarColorToCss(color), image: a && a.avatar ? a.avatar : '' }
}

export default function Avatar({ account, size = 44 }: { account: AvatarSource | null | undefined; size?: number }) {
  const { letter, css, image } = avatarOf(account)

  // 图片头像（桌面端上传）：圆形裁切
  if (image) {
    return (
      <Box
        flexShrink={0}
        w={`${size}px`}
        h={`${size}px`}
        borderRadius="full"
        overflow="hidden"
        boxShadow="var(--elev-1)"
        style={{ backgroundImage: `url(${image})`, backgroundSize: 'cover', backgroundPosition: 'center' }}
        aria-label={`头像 ${letter}`}
        role="img"
      />
    )
  }

  // 字母头像（彩色底 + 一个字母，cookie 齿贝形）
  return (
    <Box
      flexShrink={0}
      w={`${size}px`}
      h={`${size}px`}
      borderRadius="full"
      display="flex"
      alignItems="center"
      justifyContent="center"
      fontWeight={700}
      fontSize={`${Math.round(size * 0.42)}px`}
      color="#ffffff"
      style={{
        background: css,
        boxShadow: 'var(--elev-1)',
        maskImage: 'var(--mask-cookie)',
        WebkitMaskImage: 'var(--mask-cookie)',
        userSelect: 'none'
      }}
      aria-label={`头像 ${letter}`}
    >
      {letter}
    </Box>
  )
}
