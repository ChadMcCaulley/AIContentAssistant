import { ref, computed, watch } from 'vue'
import type {
  Message,
  ContentMode,
  ContentTemplate,
  ProviderConfig,
  Attachment,
  ChatApiMessage,
} from '../types'
import { CONTENT_TEMPLATES, PROVIDER_PRESETS } from '../data/templates'
import { useLLM, LLMError } from './useLLM'
import { getFallbackModel, isRateLimitError } from '../utils/models'
import {
  exportConversationMarkdown,
  messagesToMarkdown,
} from '../utils/export'
import { burstConfetti } from '../utils/confetti'
import { buildUserPayload } from '../utils/attachments'
import { hasDemoKey } from '../config/demo'

const HISTORY_KEY = 'aca:messages'
const MODE_KEY = 'aca:mode'
const FIRST_SUCCESS_KEY = 'aca:firstSuccessSeen'

/** Persist lighter history — strip large image payloads */
function serializeMessages(list: Message[]): Message[] {
  return list
    .filter((m) => !m.isStreaming)
    .slice(-40)
    .map((m) => {
      if (!m.attachments?.length) return m
      return {
        ...m,
        attachments: m.attachments.map((a) =>
          a.kind === 'image'
            ? {
                ...a,
                data: '',
                previewUrl: a.previewUrl?.startsWith('data:')
                  ? undefined
                  : a.previewUrl,
              }
            : a.kind === 'text'
              ? { ...a, data: a.data.slice(0, 2000) }
              : a,
        ),
      }
    })
}

export function useConversation() {
  const messages = ref<Message[]>([])
  const currentMode = ref<ContentMode>(loadMode())
  const input = ref('')
  const isStreaming = ref(false)
  const rateLimitFallback = ref<{ id: string; label: string } | null>(null)
  const justUnlocked = ref(false)
  /** When true, UI should open settings (send blocked for missing key) */
  const needsApiKeySetup = ref(false)

  const {
    isLoading,
    error,
    chatCompletion,
    stop,
    getApiKey,
    getStoredApiKey,
    isUsingDemoKey,
    hasDemoKey: demoAvailable,
    setApiKey,
    getProviderId,
    setProviderId,
    getModel,
    setModel,
    getBaseURL,
    setBaseURL,
    webllm,
  } = useLLM()

  const selectedProviderId = ref(getProviderId())
  const selectedModel = ref(getModel())
  const customBaseURL = ref(getBaseURL())
  const apiKeyPresent = ref(Boolean(getApiKey()))
  const usingDemoKey = ref(isUsingDemoKey())

  function refreshKeyState() {
    apiKeyPresent.value = Boolean(getApiKey())
    usingDemoKey.value = isUsingDemoKey()
    needsApiKeySetup.value = false
  }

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

  const isBrowserProvider = computed(
    () =>
      selectedProviderId.value === 'browser' ||
      Boolean(currentProvider.value.isBrowserLocal),
  )

  const isConfigured = computed(() => {
    const provider = currentProvider.value
    if (provider.isBrowserLocal || selectedProviderId.value === 'browser') {
      return Boolean(
        (selectedModel.value || provider.defaultModel || '').trim(),
      )
    }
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
      localStorage.setItem(HISTORY_KEY, JSON.stringify(serializeMessages(val)))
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
    attachments?: Attachment[],
  ): Message {
    const msg: Message = {
      id: uid(),
      role,
      content,
      timestamp: Date.now(),
      isStreaming: streaming,
      attachments,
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

  function toApiHistoryMessage(m: Message): ChatApiMessage {
    // History may lack image bytes after reload — send text only
    return { role: m.role, content: m.content }
  }

  async function send(
    overrideText?: string,
    attachments: Attachment[] = [],
  ) {
    const text = (overrideText ?? input.value).trim()
    if ((!text && !attachments.length) || isLoading.value) return

    const provider = currentProvider.value
    const apiKey = getApiKey()
    const needsKey =
      provider.requiresApiKey !== false && !provider.isBrowserLocal
    const browser = isBrowserProvider.value

    if (needsKey && !apiKey) {
      error.value =
        'Cloud models need an API key. Switch to “Browser AI (no API key)” or create a free Groq key in Settings (~1 minute).'
      needsApiKeySetup.value = true
      return
    }

    if (!browser && !provider.baseURL?.trim()) {
      error.value =
        'Please set a provider base URL in Settings (or pick Browser AI / a built-in provider).'
      needsApiKeySetup.value = true
      return
    }

    const model = selectedModel.value || provider.defaultModel
    if (!model?.trim()) {
      error.value = 'Please choose a model in Settings.'
      needsApiKeySetup.value = true
      return
    }

    rateLimitFallback.value = null
    needsApiKeySetup.value = false

    const { displayContent, apiContent } = buildUserPayload(text, attachments)
    addMessage('user', displayContent, false, attachments.length ? attachments : undefined)
    if (!overrideText) input.value = ''

    const template = currentTemplate.value
    const llmMessages: ChatApiMessage[] = []

    if (template.systemPrompt) {
      llmMessages.push({ role: 'system', content: template.systemPrompt })
    }

    if (currentMode.value === 'chat' || currentMode.value === 'custom') {
      const history = messages.value
        .filter((m) => !m.isStreaming && m.id)
        .slice(0, -1) // exclude the user message we just added — re-add with multimodal
        .filter((m) => !m.isStreaming)
        .slice(-16)
        .map(toApiHistoryMessage)
      llmMessages.push(...history)
      llmMessages.push({ role: 'user', content: apiContent })
    } else {
      llmMessages.push({ role: 'user', content: apiContent })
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
        baseURL: browser ? 'webllm://local' : baseURL,
        apiKey: browser ? '' : apiKey,
        providerId: selectedProviderId.value,
        onChunk: (delta) => {
          const idx = messages.value.findIndex((m) => m.id === assistant.id)
          if (idx !== -1) {
            messages.value[idx] = {
              ...messages.value[idx],
              content: messages.value[idx].content + delta,
            }
          }
        },
        extraHeaders: browser ? undefined : extraHeaders,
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
      if (status === 401) {
        needsApiKeySetup.value = true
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
      const atts = last.attachments
      messages.value.pop()
      send(content, atts || [])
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
    // Don't wipe a stored key when switching to browser with empty field
    if (payload.providerId === 'browser') {
      if (payload.apiKey.trim()) setApiKey(payload.apiKey)
    } else {
      setApiKey(payload.apiKey)
    }
    selectedProviderId.value = payload.providerId
    selectedModel.value = payload.model
    customBaseURL.value = payload.baseURL
    refreshKeyState()
    rateLimitFallback.value = null
  }

  function useBrowserProvider() {
    const model =
      PROVIDER_PRESETS.find((p) => p.id === 'browser')?.defaultModel ||
      'SmolLM2-360M-Instruct-q4f16_1-MLC'
    saveSettings({
      providerId: 'browser',
      model,
      baseURL: '',
      apiKey: getStoredApiKey(),
    })
  }

  function useGroqWithKey(key: string) {
    saveSettings({
      providerId: 'groq',
      model:
        PROVIDER_PRESETS.find((p) => p.id === 'groq')?.defaultModel ||
        'llama-3.1-8b-instant',
      baseURL: '',
      apiKey: key.trim(),
    })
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
  refreshKeyState()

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
    usingDemoKey,
    needsApiKeySetup,
    isBrowserProvider,
    demoAvailable: demoAvailable || hasDemoKey,
    webllm,
    CONTENT_TEMPLATES,
    PROVIDER_PRESETS,
    send,
    stop,
    clearHistory,
    regenerate,
    saveSettings,
    useBrowserProvider,
    useGroqWithKey,
    getApiKey,
    getStoredApiKey,
    clearError,
    switchToFallbackModel,
    exportMarkdown,
    getConversationMarkdown,
  }
}
