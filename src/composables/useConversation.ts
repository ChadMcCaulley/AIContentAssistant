import { ref, computed, watch } from 'vue'
import type {
  Message,
  ContentMode,
  ContentTemplate,
  ProviderConfig,
} from '../types'
import { CONTENT_TEMPLATES, PROVIDER_PRESETS } from '../data/templates'
import { useLLM, LLMError } from './useLLM'
import { getFallbackModel, isRateLimitError } from '../utils/models'
import {
  exportConversationMarkdown,
  messagesToMarkdown,
} from '../utils/export'
import { burstConfetti } from '../utils/confetti'

const HISTORY_KEY = 'aca:messages'
const MODE_KEY = 'aca:mode'
const FIRST_SUCCESS_KEY = 'aca:firstSuccessSeen'

export function useConversation() {
  const messages = ref<Message[]>([])
  const currentMode = ref<ContentMode>(loadMode())
  const input = ref('')
  const isStreaming = ref(false)
  /** Suggested lighter model after a 429 */
  const rateLimitFallback = ref<{ id: string; label: string } | null>(null)
  /** True once after the user's first successful reply this browser */
  const justUnlocked = ref(false)

  const {
    isLoading,
    error,
    chatCompletion,
    stop,
    getApiKey,
    setApiKey,
    getProviderId,
    setProviderId,
    getModel,
    setModel,
    getBaseURL,
    setBaseURL,
  } = useLLM()

  const selectedProviderId = ref(getProviderId())
  const selectedModel = ref(getModel())
  const customBaseURL = ref(getBaseURL())
  const apiKeyPresent = ref(Boolean(getApiKey()))

  const currentTemplate = computed<ContentTemplate>(
    () =>
      CONTENT_TEMPLATES.find((t) => t.id === currentMode.value) ||
      CONTENT_TEMPLATES[0],
  )

  const currentProvider = computed<ProviderConfig>(() => {
    if (selectedProviderId.value === 'custom') {
      return {
        id: 'custom',
        name: 'Custom',
        baseURL: customBaseURL.value,
        defaultModel: selectedModel.value,
        models: [],
        requiresApiKey: false,
      }
    }
    return (
      PROVIDER_PRESETS.find((p) => p.id === selectedProviderId.value) ||
      PROVIDER_PRESETS[0]
    )
  })

  const isConfigured = computed(() => {
    const provider = currentProvider.value
    const hasBase = Boolean(provider.baseURL?.trim())
    const hasModel = Boolean(
      (selectedModel.value || provider.defaultModel || '').trim(),
    )
    const needsKey = provider.requiresApiKey !== false
    return hasBase && hasModel && (!needsKey || apiKeyPresent.value)
  })

  const hasMessages = computed(() =>
    messages.value.some((m) => m.content && !m.isStreaming),
  )

  function loadMode(): ContentMode {
    try {
      const raw = localStorage.getItem(MODE_KEY)
      if (raw && CONTENT_TEMPLATES.some((t) => t.id === raw)) {
        return raw as ContentMode
      }
    } catch {
      /* ignore */
    }
    return 'chat'
  }

  function loadHistory() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as Message[]
        messages.value = parsed.map((m) => ({ ...m, isStreaming: false }))
      }
    } catch {
      /* ignore */
    }
  }

  watch(
    messages,
    (val) => {
      const toSave = val.filter((m) => !m.isStreaming).slice(-40)
      localStorage.setItem(HISTORY_KEY, JSON.stringify(toSave))
    },
    { deep: true },
  )

  watch(currentMode, (mode) => {
    localStorage.setItem(MODE_KEY, mode)
  })

  function uid() {
    return crypto.randomUUID()
  }

  function addMessage(
    role: Message['role'],
    content: string,
    streaming = false,
  ): Message {
    const msg: Message = {
      id: uid(),
      role,
      content,
      timestamp: Date.now(),
      isStreaming: streaming,
    }
    messages.value.push(msg)
    return msg
  }

  function celebrateFirstSuccess() {
    try {
      if (localStorage.getItem(FIRST_SUCCESS_KEY)) return
      localStorage.setItem(FIRST_SUCCESS_KEY, '1')
      justUnlocked.value = true
      burstConfetti()
      window.setTimeout(() => {
        justUnlocked.value = false
      }, 5000)
    } catch {
      /* ignore */
    }
  }

  async function send(overrideText?: string) {
    const text = (overrideText ?? input.value).trim()
    if (!text || isLoading.value) return

    const provider = currentProvider.value
    const apiKey = getApiKey()
    const needsKey = provider.requiresApiKey !== false

    if (needsKey && !apiKey) {
      error.value = 'Please add your API key in Settings first.'
      return
    }

    if (!provider.baseURL?.trim()) {
      error.value =
        'Please set a provider base URL in Settings (or pick a built-in provider).'
      return
    }

    const model = selectedModel.value || provider.defaultModel
    if (!model?.trim()) {
      error.value = 'Please choose a model in Settings.'
      return
    }

    rateLimitFallback.value = null
    addMessage('user', text)
    if (!overrideText) input.value = ''

    const template = currentTemplate.value
    const llmMessages: { role: string; content: string }[] = []

    if (template.systemPrompt) {
      llmMessages.push({ role: 'system', content: template.systemPrompt })
    }

    if (currentMode.value === 'chat' || currentMode.value === 'custom') {
      const history = messages.value
        .filter((m) => !m.isStreaming)
        .slice(-18)
        .map((m) => ({ role: m.role, content: m.content }))
      llmMessages.push(...history)
    } else {
      llmMessages.push({ role: 'user', content: text })
    }

    const assistant = addMessage('assistant', '', true)
    isStreaming.value = true
    error.value = null

    const baseURL = provider.baseURL

    const extraHeaders =
      selectedProviderId.value === 'openrouter'
        ? {
            'HTTP-Referer':
              typeof window !== 'undefined'
                ? window.location.origin
                : 'https://ai-content-assistant.demo',
            'X-Title': 'AI Content Assistant Portfolio Demo',
          }
        : provider.headers

    try {
      await chatCompletion({
        messages: llmMessages,
        model,
        baseURL,
        apiKey,
        onChunk: (delta) => {
          const idx = messages.value.findIndex((m) => m.id === assistant.id)
          if (idx !== -1) {
            messages.value[idx] = {
              ...messages.value[idx],
              content: messages.value[idx].content + delta,
            }
          }
        },
        extraHeaders,
      })

      const idx = messages.value.findIndex((m) => m.id === assistant.id)
      if (idx !== -1 && messages.value[idx].content.trim()) {
        celebrateFirstSuccess()
      }
    } catch (err) {
      const idx = messages.value.findIndex((m) => m.id === assistant.id)
      if (idx !== -1 && !messages.value[idx].content) {
        messages.value[idx] = {
          ...messages.value[idx],
          content:
            'Something went wrong. Please check your API key, model, base URL, or rate limits.',
        }
      }

      const msg =
        err instanceof Error
          ? err.message
          : typeof error.value === 'string'
            ? error.value
            : ''
      const status = err instanceof LLMError ? err.status : undefined
      if (status === 429 || isRateLimitError(msg)) {
        rateLimitFallback.value = getFallbackModel(model)
      }
    } finally {
      const idx = messages.value.findIndex((m) => m.id === assistant.id)
      if (idx !== -1) {
        messages.value[idx] = { ...messages.value[idx], isStreaming: false }
      }
      isStreaming.value = false
    }
  }

  function switchToFallbackModel() {
    const fb = rateLimitFallback.value
    if (!fb) return
    setModel(fb.id)
    selectedModel.value = fb.id
    rateLimitFallback.value = null
    error.value = null
  }

  function clearHistory() {
    messages.value = []
    localStorage.removeItem(HISTORY_KEY)
  }

  function regenerate() {
    while (
      messages.value.length &&
      messages.value[messages.value.length - 1].role === 'assistant'
    ) {
      messages.value.pop()
    }
    const last = messages.value[messages.value.length - 1]
    if (last && last.role === 'user') {
      const content = last.content
      messages.value.pop()
      send(content)
    }
  }

  function saveSettings(payload: {
    providerId: string
    model: string
    baseURL: string
    apiKey: string
  }) {
    setProviderId(payload.providerId)
    setModel(payload.model)
    setBaseURL(payload.baseURL)
    setApiKey(payload.apiKey)
    selectedProviderId.value = payload.providerId
    selectedModel.value = payload.model
    customBaseURL.value = payload.baseURL
    apiKeyPresent.value = Boolean(payload.apiKey.trim())
    rateLimitFallback.value = null
  }

  function clearError() {
    error.value = null
    rateLimitFallback.value = null
  }

  function exportMarkdown() {
    return exportConversationMarkdown(messages.value, {
      title: 'AI Content Assistant',
      modeLabel: currentTemplate.value.name,
    })
  }

  function getConversationMarkdown() {
    return messagesToMarkdown(messages.value, {
      title: 'AI Content Assistant',
      modeLabel: currentTemplate.value.name,
    })
  }

  loadHistory()

  return {
    messages,
    currentMode,
    currentTemplate,
    input,
    isStreaming,
    isLoading,
    error,
    selectedProviderId,
    selectedModel,
    customBaseURL,
    currentProvider,
    isConfigured,
    hasMessages,
    rateLimitFallback,
    justUnlocked,
    CONTENT_TEMPLATES,
    PROVIDER_PRESETS,
    send,
    stop,
    clearHistory,
    regenerate,
    saveSettings,
    getApiKey,
    clearError,
    switchToFallbackModel,
    exportMarkdown,
    getConversationMarkdown,
  }
}
