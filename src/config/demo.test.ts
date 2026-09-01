import { describe, expect, it } from 'vitest'
import {
  DEMO_MODEL,
  DEMO_NOTICE,
  DEMO_PROVIDER_ID,
  hasDemoKey,
} from './demo'

describe('demo config', () => {
  it('defaults to Groq-style host settings when no env key is set', () => {
    expect(DEMO_PROVIDER_ID).toBe('groq')
    expect(DEMO_MODEL).toBe('llama-3.1-8b-instant')
    expect(hasDemoKey).toBe(false)
    expect(DEMO_NOTICE).toMatch(/demo key/i)
  })
})
