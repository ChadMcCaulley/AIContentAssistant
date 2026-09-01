import type { LlmErrorKind } from '../types'
import { isRateLimitError } from './models'

export function classifyLlmError(
  message: string,
  status?: number,
): LlmErrorKind {
  if (status === 429 || isRateLimitError(message)) return 'rate_limit'
  if (status === 401 || /invalid api key|unauthorized|401/i.test(message))
    return 'auth'
  if (status === 404 || /not found|404/i.test(message)) return 'not_found'
  if (/webgpu/i.test(message)) return 'webgpu'
  if (/network error|failed to fetch|cors|load failed/i.test(message))
    return 'network'
  if (/abort|stopp(ed)?/i.test(message)) return 'aborted'
  return 'generic'
}

export function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const name = (err as { name?: string }).name
  return name === 'AbortError' || name === 'LLMCancelledError'
}
