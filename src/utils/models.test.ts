import { describe, expect, it } from 'vitest'
import {
  DEFAULT_LIGHT_MODEL,
  FALLBACK_MODELS,
  getFallbackModel,
  isRateLimitError,
} from './models'

describe('getFallbackModel', () => {
  it('returns the mapped lighter model for known heavy ids', () => {
    expect(getFallbackModel('llama-3.3-70b-versatile')).toEqual({
      id: 'llama-3.1-8b-instant',
      label: 'Llama 3.1 8B Instant',
    })
    expect(getFallbackModel('gpt-4o')).toEqual({
      id: 'gpt-4o-mini',
      label: 'GPT-4o mini',
    })
    expect(getFallbackModel('Llama-3.2-1B-Instruct-q4f16_1-MLC')).toEqual(
      FALLBACK_MODELS['Llama-3.2-1B-Instruct-q4f16_1-MLC'],
    )
    expect(getFallbackModel('meta-llama/llama-3.3-70b-instruct:free')).toEqual({
      id: 'google/gemma-2-9b-it:free',
      label: 'Gemma 2 9B (free)',
    })
  })

  it('returns null when already on a light model', () => {
    expect(getFallbackModel('llama-3.1-8b-instant')).toBeNull()
    expect(getFallbackModel('gpt-4o-mini')).toBeNull()
    expect(getFallbackModel('custom-8b-local')).toBeNull()
  })

  it('suggests the default Groq light model for unmapped vendor-style ids', () => {
    expect(getFallbackModel('mystery-70b-versatile')).toEqual(DEFAULT_LIGHT_MODEL)
  })

  it('returns null for unmapped slashed (OpenRouter-style) ids', () => {
    expect(getFallbackModel('vendor/unknown-large-model')).toBeNull()
  })
})

describe('isRateLimitError', () => {
  it('matches common rate-limit phrases case-insensitively', () => {
    expect(isRateLimitError('Rate Limit Reached')).toBe(true)
    expect(isRateLimitError('error 429')).toBe(true)
    expect(isRateLimitError('Too Many Requests')).toBe(true)
    expect(isRateLimitError('invalid api key')).toBe(false)
    expect(isRateLimitError('')).toBe(false)
  })
})
