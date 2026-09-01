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
import { useWebLLM, DEFAULT_BROWSER_MODEL } from './useWebLLM'
import { isAbortError } from '../utils/llmErrors'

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

export class LLMCancelledError extends Error {
  partial: string
  constructor(partial = '') {
    super('Generation stopped')
    this.name = 'LLMCancelledError'
    this.partial = partial
  }
}

export function useLLM() {
  const isLoading = ref(false)
  const error = ref<string | null>(null)
  let controller: AbortController | null = null

  const webllm = useWebLLM()

  /** User-provided key only (localStorage) */
  const getStoredApiKey = () => localStorage.getItem(API_KEY_KEY) || ''

  /** Resolved key: user key, else host demo key (only for the demo provider). */
  const getApiKey = () => {
    const stored = getStoredApiKey()
    if (stored) return stored
    if (hasDemoKey && getProviderId() === DEMO_PROVIDER_ID) return DEMO_API_KEY
    return ''
  }

  const isUsingDemoKey = () =>
    !getStoredApiKey() && hasDemoKey && getProviderId() === DEMO_PROVIDER_ID

  const setApiKey = (key: string) => {
    const trimmed = key.trim()
    if (trimmed) localStorage.setItem(API_KEY_KEY, trimmed)
    else localStorage.removeItem(API_KEY_KEY)
  }

  /**
   * Default provider priority:
   * 1. User choice in localStorage
   * 2. Host demo key provider
   * 3. Browser AI (no key) for portfolio try-before-signup
   */
  const getProviderId = () =>
    localStorage.getItem(PROVIDER_KEY) ||
    (hasDemoKey ? DEMO_PROVIDER_ID : 'browser')

  const setProviderId = (id: string) => localStorage.setItem(PROVIDER_KEY, id)

  const getModel = () => {
    const stored = localStorage.getItem(MODEL_KEY)
    if (stored) return stored
    if (hasDemoKey) return DEMO_MODEL
    return DEFAULT_BROWSER_MODEL
  }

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
    providerId?: string
    temperature?: number
    max_tokens?: number
    extraHeaders?: Record<string, string>
    onChunk?: (delta: string) => void
    /** When false, empty keys are allowed (Ollama / local proxies). Default true. */
    requireApiKey?: boolean
  }): Promise<string> {
    isLoading.value = true
    error.value = null
    controller = new AbortController()

    const stream = typeof options.onChunk === 'function'
    let full = ''

    const isBrowser =
      options.providerId === 'browser' ||
      options.baseURL.startsWith('webllm://')

    try {
      if (isBrowser) {
        try {
          full = await webllm.chatCompletion({
            messages: options.messages,
            model: options.model || DEFAULT_BROWSER_MODEL,
            temperature: options.temperature,
            max_tokens: options.max_tokens ?? 1024,
            onChunk: options.onChunk,
            signal: controller.signal,
          })
          return full
        } catch (err: unknown) {
          if (isAbortError(err)) {
            throw new LLMCancelledError(full)
          }
          const message =
            err instanceof Error
              ? err.message
              : 'Browser model failed to run. Try Chrome/Edge with WebGPU, or get a free Groq key.'
          error.value = message
          throw new LLMError(message)
        }
      }

      if (!options.baseURL?.trim()) {
        const msg =
          'Missing API base URL. Set a provider or custom endpoint in Settings.'
        error.value = msg
        throw new LLMError(msg)
      }

      if (!options.model?.trim()) {
        const msg = 'Missing model id. Choose or type a model in Settings.'
        error.value = msg
        throw new LLMError(msg)
      }

      const requireKey = options.requireApiKey !== false
      if (requireKey && !options.apiKey?.trim()) {
        const msg =
          'An API key is required for this cloud provider. Use Browser AI (no key), or create a free Groq key in Settings.'
        error.value = msg
        throw new LLMError(msg)
      }

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...options.extraHeaders,
      }
      if (options.apiKey?.trim()) {
        headers.Authorization = `Bearer ${options.apiKey}`
      }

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
            'Invalid API key. Open Settings and paste a valid free Groq key, or switch to Browser AI.'
        if (res.status === 429)
          msg =
            'Rate limit reached. Switch to a lighter model, wait, use Browser AI, or your own free key.'
        if (res.status === 404)
          msg =
            'Endpoint or model not found. Check base URL (should end with /v1) and model id.'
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
      if (isAbortError(err) || err instanceof LLMCancelledError) {
        throw err instanceof LLMCancelledError
          ? err
          : new LLMCancelledError(full)
      }
      if (err instanceof LLMError) {
        error.value = err.message
        throw err
      }
      if (err instanceof TypeError) {
        const message =
          'Network error -- check the base URL, that the server is running, and CORS (local tools may need OLLAMA_ORIGINS=* or a proxy).'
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
    webllm,
  }
}
