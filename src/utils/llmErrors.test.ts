import { describe, expect, it } from 'vitest'
import { classifyLlmError, isAbortError } from './llmErrors'

describe('classifyLlmError', () => {
  it('classifies HTTP 429 and rate-limit wording', () => {
    expect(classifyLlmError('nope', 429)).toBe('rate_limit')
    expect(classifyLlmError('Rate limit exceeded')).toBe('rate_limit')
    expect(classifyLlmError('HTTP 429 from provider')).toBe('rate_limit')
    expect(classifyLlmError('Too many requests, slow down')).toBe('rate_limit')
  })

  it('classifies auth failures from status or message', () => {
    expect(classifyLlmError('nope', 401)).toBe('auth')
    expect(classifyLlmError('Invalid API key')).toBe('auth')
    expect(classifyLlmError('Unauthorized')).toBe('auth')
    expect(classifyLlmError('error 401 from gateway')).toBe('auth')
  })

  it('classifies missing endpoint or model', () => {
    expect(classifyLlmError('nope', 404)).toBe('not_found')
    expect(classifyLlmError('Model not found')).toBe('not_found')
    expect(classifyLlmError('404 on /chat/completions')).toBe('not_found')
  })

  it('classifies WebGPU, network, and abort wording', () => {
    expect(classifyLlmError('WebGPU is not available')).toBe('webgpu')
    expect(classifyLlmError('Network error -- check CORS')).toBe('network')
    expect(classifyLlmError('Failed to fetch')).toBe('network')
    expect(classifyLlmError('CORS blocked the request')).toBe('network')
    expect(classifyLlmError('Load failed')).toBe('network')
    expect(classifyLlmError('The user aborted the request')).toBe('aborted')
    expect(classifyLlmError('Generation stopped')).toBe('aborted')
  })

  it('falls back to generic', () => {
    expect(classifyLlmError('something unexpected')).toBe('generic')
    expect(classifyLlmError('', 500)).toBe('generic')
  })

  it('prefers status 429 over other wording in the same message', () => {
    expect(classifyLlmError('unauthorized but also 429', 429)).toBe('rate_limit')
  })
})

describe('isAbortError', () => {
  it('detects AbortError and LLMCancelledError by name', () => {
    expect(isAbortError(new DOMException('Aborted', 'AbortError'))).toBe(true)
    const cancelled = new Error('Generation stopped')
    cancelled.name = 'LLMCancelledError'
    expect(isAbortError(cancelled)).toBe(true)
  })

  it('rejects unrelated values', () => {
    expect(isAbortError(null)).toBe(false)
    expect(isAbortError(undefined)).toBe(false)
    expect(isAbortError('AbortError')).toBe(false)
    expect(isAbortError(new Error('aborted'))).toBe(false)
    expect(isAbortError({ name: 'TypeError' })).toBe(false)
  })
})
