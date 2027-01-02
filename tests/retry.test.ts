import { describe, it, expect } from 'vitest'
import { noRetryError, withRetry } from '../src/shared/retry'

describe('withRetry（v2.8.1 请求重试）', () => {
  it('首次成功不重试', async () => {
    let calls = 0
    const v = await withRetry(async () => {
      calls++
      return 42
    })
    expect(v).toBe(42)
    expect(calls).toBe(1)
  })

  it('失败后重试直至成功', async () => {
    let calls = 0
    const v = await withRetry(
      async () => {
        calls++
        if (calls < 3) throw new Error('ECONNRESET')
        return 'ok'
      },
      { baseDelayMs: 1 }
    )
    expect(v).toBe('ok')
    expect(calls).toBe(3)
  })

  it('超过次数后抛出最后一次错误', async () => {
    let calls = 0
    await expect(
      withRetry(
        async () => {
          calls++
          throw new Error('boom')
        },
        { tries: 3, baseDelayMs: 1 }
      )
    ).rejects.toThrow('boom')
    expect(calls).toBe(3)
  })

  it('noRetry 错误不重试（HTTP 非 2xx）', async () => {
    let calls = 0
    await expect(
      withRetry(
        async () => {
          calls++
          throw noRetryError('HTTP 404')
        },
        { baseDelayMs: 1 }
      )
    ).rejects.toThrow('HTTP 404')
    expect(calls).toBe(1)
  })
})
