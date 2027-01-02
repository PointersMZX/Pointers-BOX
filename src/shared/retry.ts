// 请求重试（v2.8.1）：服务器/移动网络会间歇性重置连接（ECONNRESET），不带重试的请求
// 容易直接失败（安卓端启动时并发 4 路数据 + 2 路密钥请求，全部无重试 → 全部失败）。
// 统一在数据/密钥拉取处加重试 + 指数退避；HTTP 非 2xx 属于业务性失败，不重试（noRetry）。
export interface RetryOptions {
  /** 最多尝试次数（含首次），默认 5 */
  tries?: number
  /** 退避基数（毫秒）：第 i 次失败后等 min(base * 2^i, maxDelayMs)，默认 350 */
  baseDelayMs?: number
  /** 单次退避上限（毫秒），默认 4000 */
  maxDelayMs?: number
}

export function noRetryError(message: string): Error {
  const err = new Error(message) as Error & { noRetry?: boolean }
  err.noRetry = true
  return err
}

export async function withRetry<T>(fn: () => Promise<T>, opts: RetryOptions = {}): Promise<T> {
  const tries = Math.max(1, opts.tries ?? 5)
  const base = opts.baseDelayMs ?? 350
  const maxDelay = opts.maxDelayMs ?? 4000
  let lastErr: unknown
  for (let i = 0; i < tries; i++) {
    try {
      return await fn()
    } catch (e) {
      lastErr = e
      if (e && typeof e === 'object' && (e as { noRetry?: boolean }).noRetry) throw e
      if (i < tries - 1) {
        const delay = Math.min(maxDelay, base * Math.pow(2, i))
        await new Promise<void>((resolve) => setTimeout(resolve, delay))
      }
    }
  }
  throw lastErr
}
