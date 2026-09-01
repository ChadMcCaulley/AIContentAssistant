import { describe, expect, it } from 'vitest'
import {
  CONTENT_TEMPLATES,
  CUSTOM_ENDPOINT_PRESETS,
  PROVIDER_PRESETS,
} from './templates'
import type { ContentMode, ProviderId } from '../types'

const REQUIRED_MODES: ContentMode[] = [
  'chat',
  'blog',
  'linkedin',
  'twitter',
  'product',
  'email',
  'outline',
  'custom',
]

const REQUIRED_PROVIDERS: ProviderId[] = [
  'browser',
  'groq',
  'openrouter',
  'openai',
  'custom',
]

describe('CONTENT_TEMPLATES', () => {
  it('covers every content mode with unique ids', () => {
    const ids = CONTENT_TEMPLATES.map((t) => t.id)
    expect(ids).toEqual(expect.arrayContaining(REQUIRED_MODES))
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('gives every studio mode a system prompt except custom', () => {
    for (const t of CONTENT_TEMPLATES) {
      expect(t.name).toBeTruthy()
      expect(t.placeholder).toBeTruthy()
      if (t.id === 'custom') {
        expect(t.systemPrompt).toBe('')
      } else {
        expect(t.systemPrompt.length).toBeGreaterThan(40)
      }
    }
  })
})

describe('PROVIDER_PRESETS', () => {
  it('includes built-in providers with consistent defaults', () => {
    const ids = PROVIDER_PRESETS.map((p) => p.id)
    expect(ids).toEqual(expect.arrayContaining(REQUIRED_PROVIDERS))

    const browser = PROVIDER_PRESETS.find((p) => p.id === 'browser')
    expect(browser?.isBrowserLocal).toBe(true)
    expect(browser?.requiresApiKey).toBe(false)
    expect(browser?.baseURL).toBe('webllm://local')
    expect(browser?.models.length).toBeGreaterThan(0)

    const groq = PROVIDER_PRESETS.find((p) => p.id === 'groq')
    expect(groq?.requiresApiKey).toBe(true)
    expect(groq?.baseURL).toContain('/openai/v1')
    expect(groq?.defaultModel).toBe('llama-3.1-8b-instant')

    const openrouter = PROVIDER_PRESETS.find((p) => p.id === 'openrouter')
    expect(openrouter?.headers?.['HTTP-Referer']).toBeTruthy()
    expect(openrouter?.headers?.['X-Title']).toBeTruthy()

    const custom = PROVIDER_PRESETS.find((p) => p.id === 'custom')
    expect(custom?.requiresApiKey).toBe(false)
    expect(custom?.baseURL).toBe('')
  })
})

describe('CUSTOM_ENDPOINT_PRESETS', () => {
  it('offers local and proxy one-click fills', () => {
    const ids = CUSTOM_ENDPOINT_PRESETS.map((p) => p.id)
    expect(ids).toEqual(['ollama', 'lmstudio', 'openai-proxy'])
    const ollama = CUSTOM_ENDPOINT_PRESETS[0]
    expect(ollama.baseURL).toBe('http://localhost:11434/v1')
    expect(ollama.requiresApiKey).toBe(false)
    expect(CUSTOM_ENDPOINT_PRESETS[2].requiresApiKey).toBe(true)
  })
})
