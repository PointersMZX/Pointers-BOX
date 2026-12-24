// 开发者模式（Root 权限）两步激活（v2.7.0 按账号系统规范 §5.3）：
// 第 1 步：数据文件 passwords.mcx 里的 Root 当期密码（服务端可轮换，非写死；由 accountStore.activate 处理）。
// 第 2 步：随机填空「X 代表哪一位？请输入完整姓名」（9 题池，故意不做选择题避免送答案）。
// 必须答对第 1 步才能看到第 2 步；dev 权限一次永久、可由开发者手动关闭。
// 参考实现：甘露影视 dev-activation.js（同 9 人名单）。

export interface DevRole {
  char: string
  label: string
}

/** 九个成员（第 2 步随机题池；「邓」在「甘」后，全名 邓雨嘉） */
export const DEV_ROLES: DevRole[] = [
  { char: '罗', label: '罗以澄' },
  { char: '曹', label: '曹芷荧' },
  { char: '甘', label: '甘晞彤' },
  { char: '邓', label: '邓雨嘉' },
  { char: '李', label: '李文馨' },
  { char: '王', label: '王雨欣' },
  { char: '胡', label: '胡清瑶' },
  { char: '周', label: '周紫蕊' },
  { char: '戴', label: '戴千珺' }
]

/** 随机抽一个成员作为第 2 步题目（含正确答案 label） */
export function devQuestion(): {
  question: string
  expectedLabel: string
} {
  const r = DEV_ROLES[Math.floor(Math.random() * DEV_ROLES.length)]
  if (!r) return { question: '', expectedLabel: '' }
  return {
    question: `「${r.char}」代表哪一位？请输入完整姓名。`,
    expectedLabel: r.label
  }
}

/** 第 2 步答案校验：姓名须等于随机题正确答案 */
export function verifyDevQuestion(answer: string, expectedLabel: string): boolean {
  return answer.trim() === expectedLabel
}
