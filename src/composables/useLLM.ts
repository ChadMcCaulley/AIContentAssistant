import { ref } from 'vue'
import { PROVIDER_PRESETS } from '../data/templates'
import {
  DEMO_API_KEY,
  DEMO_PROVIDER_ID,
  DEMO_MODEL,
  DEMO_BASE_URL,
  hasDemoKey,
} from '../config/demo'
import type { ChatApiMessage } from '../types'

const API_KEY_KEY = 'aca:apiKey'
const PROVIDER_KEY = 'aca:providerId'
const MODEL_KEY = 'aca:model'
const BASE_URL_KEY = 'aca:baseURL'

export class LLMError extends Error {
  status?: number
  constructor(message: string, status?: number) {
    super(message)
    this.name = 'LLMError'
    this.status = status
  }
}

export function useLLM() {
  const isLoading = ref(false)
  const error = ref<string | null>(null)
  let controller: AbortController | null = null

  /** User-provided key only (localStorage) */
  const getStoredApiKey = () => localStorage.getItem(API_KEY_KEY) || ''

  /** Resolved key: user key, else shared demo key */
  const getApiKey = () => getStoredApiKey() || DEMO_API_KEY

  const isUsingDemoKey = () => !getStoredApiKey() && hasDemoKey

  const setApiKey = (key: string) => {
    const trimmed = key.trim()
    if (trimmed) localStorage.setItem(API_KEY_KEY, trimmed)
    else localStorage.removeItem(API_KEY_KEY)
  }

  const getProviderId = () =>
    localStorage.getItem(PROVIDER_KEY) ||
    (hasDemoKey ? DEMO_PROVIDER_ID : 'groq')

  const setProviderId = (id: string) => localStorage.setItem(PROVIDER_KEY, id)

  const getModel = () =>
    localStorage.getItem(MODEL_KEY) ||
    (hasDemoKey ? DEMO_MODEL : 'llama-3.3-70b-versatile')

  const setModel = (m: string) => localStorage.setItem(MODEL_KEY, m)

  const getBaseURL = () => localStorage.getItem(BASE_URL_KEY) || DEMO_BASE_URL || ''
  const setBaseURL = (u: string) => {
    const trimmed = u.trim()
    if (trimmed) localStorage.setItem(BASE_URL_KEY, trimmed)
    else localStorage.removeItem(BASE_URL_KEY)
  }

  async function chatCompletion(options: {
    messages: ChatApiMessage[]
    model: string
    baseURL: string
    apiKey: string
    temperature?: number
    max_tokens?: number
    extraHeaders?: Record<string, string>
    onChunk?: (delta: string) => void
  }): Promise<string> {
    isLoading.value = true
    error.value = null
    controller = new AbortController()

    const stream = typeof options.onChunk === 'function'
    let full = ''

    if (!options.baseURL?.trim()) {
      const msg =
        'Missing API base URL. Set a provider or custom endpoint in Settings.'
      error.value = msg
      isLoading.value = false
      throw new LLMError(msg)
    }

    if (!options.model?.trim()) {
      const msg = 'Missing model id. Choose or type a model in Settings.'
      error.value = msg
      isLoading.value = false
      throw new LLMError(msg)
    }

    if (!options.apiKey?.trim()) {
      const msg =
        'An API key is required. Open Settings and paste a free Groq or OpenRouter key.'
      error.value = msg
      isLoading.value = false
      throw new LLMError(msg)
    }

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...options.extraHeaders,
      }
      headers.Authorization = `Bearer ${options.apiKey}`

      const res = await fetch(
        `${options.baseURL.replace(/\/$/, '')}/chat/completions`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model: options.model,
            messages: options.messages,
            stream,
            temperature: options.temperature ?? 0.7,
            max_tokens: options.max_tokens ?? 2048,
          }),
          signal: controller.signal,
        },
      )

      if (!res.ok) {
        let msg = `Error ${res.status}`
        try {
          const body = await res.json()
          msg = body.error?.message || body.message || msg
        } catch {
          /* ignore */
        }
        if (res.status === 401)
          msg =
            'Invalid API key. Open Settings and paste a valid key (demo keys expire or get rate-limited).'
        if (res.status === 429)
          msg =
            'Rate limit reached. Free tiers are limited — switch to a lighter model, wait, or use your own API key in Settings.'
        if (res.status === 404)
          msg =
            'Endpoint or model not found. Check base URL (should end with /v1) and model id. Vision models may be required for images.'
        throw new LLMError(msg, res.status)
      }

      if (!stream) {
        const data = await res.json()
        full = data.choices?.[0]?.message?.content ?? ''
        return full
      }

      const reader = res.body!.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          const trimmed = line.trim()
          if (!trimmed.startsWith('data:')) continue
          const data = trimmed.slice(5).trim()
          if (data === '[DONE]') continue
          try {
            const parsed = JSON.parse(data)
            const delta = parsed.choices?.[0]?.delta?.content
            if (delta) {
              full += delta
              options.onChunk!(delta)
            }
          } catch {
            /* ignore partial SSE */
          }
        }
      }
      return full
    } catch (err: unknown) {
      if (
        (err instanceof DOMException || err instanceof Error) &&
        err.name === 'AbortError'
      ) {
        return full
      }
      if (err instanceof LLMError) {
        error.value = err.message
        throw err
      }
      if (err instanceof TypeError) {
        const message =
          'Network error — check the base URL, that the server is running, and CORS (local tools may need OLLAMA_ORIGINS=* or a proxy).'
        error.value = message
        throw new LLMError(message)
      }
      const message = err instanceof Error ? err.message : 'Request failed'
      error.value = message
      throw new LLMError(message)
    } finally {
      isLoading.value = false
      controller = null
    }
  }

  function stop() {
    controller?.abort()
  }

  return {
    isLoading,
    error,
    chatCompletion,
    stop,
    getApiKey,
    getStoredApiKey,
    isUsingDemoKey,
    hasDemoKey,
    setApiKey,
    getProviderId,
    setProviderId,
    getModel,
    setModel,
    getBaseURL,
    setBaseURL,
    PROVIDER_PRESETS,
  }
}
