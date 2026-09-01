import { ref, computed, watch } from 'vue'
import type {
  Message,
  ContentMode,
  ContentTemplate,
  ProviderConfig,
  Attachment,
  ChatApiMessage,
  LlmErrorKind,
  MessageStatus,
  ChatSession,
} from '../types'
import { CONTENT_TEMPLATES, PROVIDER_PRESETS } from '../data/templates'
import { useLLM, LLMError, LLMCancelledError } from './useLLM'
import { getFallbackModel } from '../utils/models'
import { classifyLlmError, isAbortError } from '../utils/llmErrors'
import {
  exportConversationMarkdown,
  messagesToMarkdown,
} from '../utils/export'
import { burstConfetti } from '../utils/confetti'
import { buildUserPayload } from '../utils/attachments'
import { hasDemoKey } from '../config/demo'
import {
  readSessionIdFromLocation,
  writeSessionIdToLocation,
  readModeFromLocation,
  writeModeToLocation,
} from '../utils/sessionUrl'

const HISTORY_KEY = 'aca:messages'
const SESSIONS_KEY = 'aca:sessions'
const MODE_KEY = 'aca:mode'
const FIRST_SUCCESS_KEY = 'aca:firstSuccessSeen'
const MAX_SESSIONS = 30

function titleFromMessages(list: Message[]): string {
  const first =
    list.find((m) => m.role === 'user' && m.content.trim()) ||
    list.find((m) => m.content.trim())
  if (!first) return 'New chat'
  const text = first.content.replace(/\s+/g, ' ').trim()
  return text.length > 52 ? text.slice(0, 49) + '...' : text
}

function sessionHasContent(list: Message[]): boolean {
  return list.some(
    (m) => Boolean(m.content && m.content.trim()) || Boolean(m.attachments?.length),
  )
}

function snapshotInFlight(m: Message): Message {
  if (!m.isStreaming && m.status !== 'streaming') return m
  const hasPartial = Boolean(m.content?.trim())
  return {
    ...m,
    isStreaming: false,
    status: 'cancelled',
    errorKind: 'aborted',
    errorMessage: hasPartial
      ? 'Stopped. Partial reply kept.'
      : 'Stopped before a reply.',
  }
}

/** Persist lighter history -- strip large image payloads */
function serializeMessages(list: Message[]): Message[] {
  return list.slice(-40).map((m) => {
    const normalized = snapshotInFlight(m)
    if (!normalized.attachments?.length) return normalized
    return {
      ...normalized,
      attachments: normalized.attachments.map((a) =>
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
  const sessions = ref<ChatSession[]>([])
  const currentSessionId = ref<string | null>(null)
  const currentMode = ref<ContentMode>(loadMode())
  const input = ref('')
  const isStreaming = ref(false)
  const rateLimitFallback = ref<{ id: string; label: string } | null>(null)
  const justUnlocked = ref(false)
  /** When true, UI should open settings (send blocked for missing key) */
  const needsApiKeySetup = ref(false)
  /** Increments each time Settings should reopen (watchers miss a sticky true). */
  const setupRequestId = ref(0)
  const errorKind = ref<LlmErrorKind | null>(null)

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

  function isContentMode(id: string | null | undefined): id is ContentMode {
    return Boolean(id && CONTENT_TEMPLATES.some((t) => t.id === id))
  }

  function persistMode(mode: ContentMode) {
    try {
      localStorage.setItem(MODE_KEY, mode)
    } catch {
      /* ignore */
    }
  }

  function loadMode(): ContentMode {
    const fromUrl = readModeFromLocation()
    if (isContentMode(fromUrl)) return fromUrl
    try {
      const raw = localStorage.getItem(MODE_KEY)
      if (isContentMode(raw)) return raw
    } catch {
      /* ignore */
    }
    return 'chat'
  }

  function persistSessions() {
    try {
      localStorage.setItem(
        SESSIONS_KEY,
        JSON.stringify(
          sessions.value.map((sess) => ({
            ...sess,
            messages: serializeMessages(sess.messages),
          })),
        ),
      )
    } catch {
      /* ignore */
    }
  }

  function upsertCurrentSession() {
    if (!sessionHasContent(messages.value)) return
    const now = Date.now()
    const packed = serializeMessages(messages.value)
    if (!currentSessionId.value) {
      currentSessionId.value = uid()
      const created = packed[0]?.timestamp || now
      const session: ChatSession = {
        id: currentSessionId.value,
        title: titleFromMessages(packed),
        createdAt: created,
        updatedAt: now,
        messages: packed,
        mode: currentMode.value,
      }
      sessions.value = [
        session,
        ...sessions.value.filter((x) => x.id !== session.id),
      ].slice(0, MAX_SESSIONS)
    } else {
      const id = currentSessionId.value
      sessions.value = sessions.value
        .map((sess) =>
          sess.id === id
            ? {
                ...sess,
                title: sess.titleUserSet
                  ? sess.title
                  : titleFromMessages(packed) || sess.title,
                updatedAt: now,
                messages: packed,
                mode: currentMode.value,
              }
            : sess,
        )
        .sort((a, b) => (a.id === id ? -1 : b.id === id ? 1 : 0))
    }
    persistSessions()
  }

  function migrateLegacyMessages() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as Message[]
      const normalized = parsed.map((m) => ({
        ...snapshotInFlight(m),
        isStreaming: false,
      }))
      if (!sessionHasContent(normalized)) {
        localStorage.removeItem(HISTORY_KEY)
        return
      }
      const firstId = normalized[0]?.id
      const already = sessions.value.some(
        (sess) => firstId && sess.messages[0]?.id === firstId,
      )
      if (!already) {
        const session: ChatSession = {
          id: uid(),
          title: titleFromMessages(normalized),
          createdAt: normalized[0]?.timestamp || Date.now(),
          updatedAt: Date.now(),
          messages: serializeMessages(normalized),
        }
        sessions.value = [session, ...sessions.value].slice(0, MAX_SESSIONS)
        persistSessions()
      }
      localStorage.removeItem(HISTORY_KEY)
    } catch {
      /* ignore */
    }
  }

  function loadSessions() {
    try {
      const raw = localStorage.getItem(SESSIONS_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as ChatSession[]
        if (Array.isArray(parsed)) {
          sessions.value = parsed.map((sess) => ({
            ...sess,
            messages: (sess.messages || []).map((m) => ({
              ...snapshotInFlight(m),
              isStreaming: false,
            })),
          }))
        }
      }
    } catch {
      /* ignore */
    }
    migrateLegacyMessages()
    // Bare visit: new empty chat. Never restore the last transcript from storage.
    // If the URL has a known session id (?s= or ?session=), reopen it after the reset.
    const fromUrl = readSessionIdFromLocation()
    messages.value = []
    currentSessionId.value = null
    if (fromUrl) openSession(fromUrl)
  }

  function startNewChat() {
    if (isStreaming.value || isLoading.value) {
      stop()
    }
    currentSessionId.value = null
    messages.value = []
    error.value = null
    errorKind.value = null
    rateLimitFallback.value = null
  }

  function openSession(id: string) {
    const sess = sessions.value.find((x) => x.id === id)
    if (!sess) return
    if (isStreaming.value || isLoading.value) {
      stop()
    }
    currentSessionId.value = sess.id
    messages.value = sess.messages.map((m) => ({
      ...snapshotInFlight(m),
      isStreaming: false,
    }))
    if (isContentMode(sess.mode)) {
      currentMode.value = sess.mode
    }
    error.value = null
    errorKind.value = null
  }

  function deleteSession(id: string) {
    const exists = sessions.value.some((sess) => sess.id === id)
    if (!exists) return
    const wasCurrent = currentSessionId.value === id
    sessions.value = sessions.value.filter((sess) => sess.id !== id)
    persistSessions()
    if (wasCurrent) {
      startNewChat()
    }
  }

  function renameSession(id: string, title: string) {
    const next = title.trim()
    if (!next) return
    let found = false
    sessions.value = sessions.value.map((sess) => {
      if (sess.id !== id) return sess
      found = true
      return { ...sess, title: next, titleUserSet: true }
    })
    if (found) persistSessions()
  }

  watch(
    messages,
    (val) => {
      if (!val.length) {
        localStorage.removeItem(HISTORY_KEY)
      } else {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(serializeMessages(val)))
      }
      upsertCurrentSession()
    },
    { deep: true },
  )

  watch(
    currentMode,
    (mode) => {
      persistMode(mode)
      writeModeToLocation(mode)
    },
    { flush: 'sync' },
  )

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
      status: streaming ? 'streaming' : 'complete',
      attachments,
    }
    messages.value.push(msg)
    return msg
  }

  function requestSetup(kind: LlmErrorKind) {
    errorKind.value = kind
    needsApiKeySetup.value = true
    setupRequestId.value += 1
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
    if ((!text && !attachments.length) || isLoading.value || isStreaming.value)
      return

    const provider = currentProvider.value
    const apiKey = getApiKey()
    const needsKey =
      provider.requiresApiKey !== false && !provider.isBrowserLocal
    const browser = isBrowserProvider.value

    if (needsKey && !apiKey) {
      error.value =
        'Cloud models need an API key. Switch to Browser AI (no API key) or create a free Groq key in Settings (~1 minute).'
      requestSetup('auth')
      return
    }

    if (!browser && !provider.baseURL?.trim()) {
      error.value =
        'Please set a provider base URL in Settings (or pick Browser AI / a built-in provider).'
      requestSetup('not_found')
      return
    }

    const model = selectedModel.value || provider.defaultModel
    if (!model?.trim()) {
      error.value = 'Please choose a model in Settings.'
      requestSetup('not_found')
      return
    }

    rateLimitFallback.value = null
    errorKind.value = null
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
    assistant.status = 'streaming'
    isStreaming.value = true
    error.value = null
    errorKind.value = null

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
        requireApiKey: needsKey,
      })

      const idx = messages.value.findIndex((m) => m.id === assistant.id)
      if (idx !== -1) {
        const hasText = Boolean(messages.value[idx].content.trim())
        if (hasText) {
          messages.value[idx] = {
            ...messages.value[idx],
            status: 'complete',
            errorKind: undefined,
            errorMessage: undefined,
          }
          celebrateFirstSuccess()
        } else {
          const emptyMsg =
            'The model returned an empty reply. Retry or try a different provider.'
          messages.value[idx] = {
            ...messages.value[idx],
            status: 'error',
            errorKind: 'generic',
            errorMessage: emptyMsg,
          }
          error.value = emptyMsg
          errorKind.value = 'generic'
        }
      }
    } catch (err) {
      const cancelled =
        err instanceof LLMCancelledError || isAbortError(err)
      const msg =
        err instanceof Error
          ? err.message
          : typeof error.value === 'string'
            ? error.value
            : ''
      const httpStatus = err instanceof LLMError ? err.status : undefined
      const kind = cancelled
        ? 'aborted'
        : classifyLlmError(msg, httpStatus)
      const nextStatus: MessageStatus = cancelled
        ? 'cancelled'
        : kind === 'rate_limit'
          ? 'rate_limit'
          : 'error'

      const idx = messages.value.findIndex((m) => m.id === assistant.id)
      if (idx !== -1) {
        const hasPartial = Boolean(messages.value[idx].content.trim())
        messages.value[idx] = {
          ...messages.value[idx],
          status: nextStatus,
          errorKind: kind,
          errorMessage: cancelled
            ? hasPartial
              ? 'Stopped. Partial reply kept.'
              : 'Stopped before a reply.'
            : msg || 'Something went wrong. Check the provider, model, or rate limits.',
        }
      }

      if (cancelled) {
        error.value = null
        errorKind.value = null
        rateLimitFallback.value = null
      } else {
        error.value =
          msg ||
          'Something went wrong. Check your API key, model, base URL, or rate limits.'
        errorKind.value = kind
        if (kind === 'rate_limit') {
          rateLimitFallback.value = getFallbackModel(model)
        }
        if (kind === 'auth') {
          requestSetup('auth')
        }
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
    errorKind.value = null
    retryLast()
  }

  function clearHistory() {
    const id = currentSessionId.value
    messages.value = []
    localStorage.removeItem(HISTORY_KEY)
    currentSessionId.value = null
    if (id) {
      sessions.value = sessions.value.filter((sess) => sess.id !== id)
      persistSessions()
    }
  }

  function regenerate() {
    if (isStreaming.value || isLoading.value) return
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
      void send(content, atts || [])
    }
  }

  function retryLast() {
    regenerate()
  }

  async function preloadBrowserModel() {
    if (!isBrowserProvider.value) return
    const model =
      selectedModel.value ||
      currentProvider.value.defaultModel ||
      'SmolLM2-360M-Instruct-q4f16_1-MLC'
    try {
      error.value = null
      errorKind.value = null
      await webllm.ensureEngine(model)
    } catch (err) {
      if (isAbortError(err)) return
      const message =
        err instanceof Error
          ? err.message
          : 'Could not download the browser model.'
      error.value = message
      errorKind.value = classifyLlmError(message)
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
    const preset = PROVIDER_PRESETS.find((p) => p.id === payload.providerId)
    const keyOptional =
      payload.providerId === 'browser' ||
      Boolean(preset?.isBrowserLocal) ||
      preset?.requiresApiKey === false
    // Don't wipe a stored cloud key when connecting Browser AI / Ollama
    if (keyOptional && !payload.apiKey.trim()) {
      /* keep existing key */
    } else {
      setApiKey(payload.apiKey)
    }
    selectedProviderId.value = payload.providerId
    selectedModel.value = payload.model
    customBaseURL.value = payload.baseURL
    refreshKeyState()
    rateLimitFallback.value = null
    errorKind.value = null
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
    errorKind.value = null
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

  loadSessions()
  writeSessionIdToLocation(currentSessionId.value)
  writeModeToLocation(currentMode.value)
  persistMode(currentMode.value)
  watch(
    currentSessionId,
    (id) => {
      writeSessionIdToLocation(id)
    },
    { flush: 'sync' },
  )
  refreshKeyState()

  return {
    messages,
    sessions,
    currentSessionId,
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
    errorKind,
    justUnlocked,
    usingDemoKey,
    needsApiKeySetup,
    setupRequestId,
    isBrowserProvider,
    demoAvailable: demoAvailable || hasDemoKey,
    webllm,
    CONTENT_TEMPLATES,
    PROVIDER_PRESETS,
    send,
    stop,
    clearHistory,
    startNewChat,
    openSession,
    deleteSession,
    renameSession,
    regenerate,
    retryLast,
    preloadBrowserModel,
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
