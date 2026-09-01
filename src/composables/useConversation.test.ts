import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import type { Attachment, ChatApiMessage } from '../types'

const { llm, LLMError, LLMCancelledError } = vi.hoisted(() => {
  class LLMError extends Error {
    status?: number
    constructor(message: string, status?: number) {
      super(message)
      this.name = 'LLMError'
      this.status = status
    }
  }
  class LLMCancelledError extends Error {
    partial: string
    constructor(partial = '') {
      super('Generation stopped')
      this.name = 'LLMCancelledError'
      this.partial = partial
    }
  }

  const isLoading = { value: false }
  const error = { value: null as string | null }
  const stored = {
    apiKey: '',
    providerId: 'browser',
    model: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
    baseURL: '',
  }

  const llm = {
    isLoading,
    error,
    chatCompletion: vi.fn(),
    stop: vi.fn(),
    getApiKey: vi.fn(() => stored.apiKey),
    getStoredApiKey: vi.fn(() => stored.apiKey),
    isUsingDemoKey: vi.fn(() => false),
    hasDemoKey: false,
    setApiKey: vi.fn((key: string) => {
      stored.apiKey = key.trim()
    }),
    getProviderId: vi.fn(() => stored.providerId),
    setProviderId: vi.fn((id: string) => {
      stored.providerId = id
    }),
    getModel: vi.fn(() => stored.model),
    setModel: vi.fn((m: string) => {
      stored.model = m
    }),
    getBaseURL: vi.fn(() => stored.baseURL),
    setBaseURL: vi.fn((u: string) => {
      stored.baseURL = u.trim()
    }),
    webllm: {
      ensureEngine: vi.fn().mockResolvedValue({}),
    },
    stored,
  }

  return { llm, LLMError, LLMCancelledError }
})

vi.mock('./useLLM', () => ({
  LLMError,
  LLMCancelledError,
  useLLM: () => llm,
}))

vi.mock('../utils/confetti', () => ({
  burstConfetti: vi.fn(),
}))

import { burstConfetti } from '../utils/confetti'
import { useConversation } from './useConversation'

function resetStored() {
  llm.stored.apiKey = ''
  llm.stored.providerId = 'browser'
  llm.stored.model = 'SmolLM2-360M-Instruct-q4f16_1-MLC'
  llm.stored.baseURL = ''
  llm.isLoading.value = false
  llm.error.value = null
  llm.getApiKey.mockImplementation(() => llm.stored.apiKey)
  llm.getStoredApiKey.mockImplementation(() => llm.stored.apiKey)
  llm.getProviderId.mockImplementation(() => llm.stored.providerId)
  llm.getModel.mockImplementation(() => llm.stored.model)
  llm.getBaseURL.mockImplementation(() => llm.stored.baseURL)
  llm.setApiKey.mockImplementation((key: string) => {
    llm.stored.apiKey = key.trim()
  })
  llm.setProviderId.mockImplementation((id: string) => {
    llm.stored.providerId = id
  })
  llm.setModel.mockImplementation((m: string) => {
    llm.stored.model = m
  })
  llm.setBaseURL.mockImplementation((u: string) => {
    llm.stored.baseURL = u.trim()
  })
  llm.chatCompletion.mockReset()
  llm.webllm.ensureEngine.mockReset()
  llm.webllm.ensureEngine.mockResolvedValue({})
}

async function succeedWith(text: string) {
  llm.chatCompletion.mockImplementation(async (opts: { onChunk?: (d: string) => void }) => {
    opts.onChunk?.(text)
    return text
  })
}

describe('useConversation', () => {
  beforeEach(() => {
    localStorage.clear()
    resetStored()
    vi.mocked(burstConfetti).mockReset()
  })

  it('loads a valid stored mode and ignores unknown modes', () => {
    localStorage.setItem('aca:mode', 'blog')
    const conv = useConversation()
    expect(conv.currentMode.value).toBe('blog')
    expect(conv.currentTemplate.value.id).toBe('blog')

    window.history.replaceState(null, '', '/')
    localStorage.setItem('aca:mode', 'not-a-mode')
    const again = useConversation()
    expect(again.currentMode.value).toBe('chat')
    expect(new URLSearchParams(window.location.search).get('mode')).toBeNull()
  })

  it('applies a valid URL mode on a new chat over localStorage', () => {
    localStorage.setItem('aca:mode', 'email')
    window.history.replaceState(null, '', '/?mode=linkedin')
    const conv = useConversation()
    expect(conv.currentMode.value).toBe('linkedin')
    expect(conv.currentSessionId.value).toBeNull()
    const params = new URLSearchParams(window.location.search)
    expect(params.get('mode')).toBe('linkedin')
    expect(params.get('s')).toBeNull()
    expect(localStorage.getItem('aca:mode')).toBe('linkedin')
  })

  it('omits default chat from the URL and never writes mode=chat', () => {
    window.history.replaceState(null, '', '/?mode=blog')
    const conv = useConversation()
    expect(conv.currentMode.value).toBe('blog')
    conv.currentMode.value = 'chat'
    const params = new URLSearchParams(window.location.search)
    expect(params.get('mode')).toBeNull()
    expect(params.has('mode')).toBe(false)
    expect(localStorage.getItem('aca:mode')).toBe('chat')
  })

  it('ignores an invalid URL mode and falls back to localStorage then chat', () => {
    localStorage.setItem('aca:mode', 'outline')
    window.history.replaceState(null, '', '/?mode=not-a-mode')
    const conv = useConversation()
    expect(conv.currentMode.value).toBe('outline')
    expect(new URLSearchParams(window.location.search).get('mode')).toBe(
      'outline',
    )

    localStorage.removeItem('aca:mode')
    window.history.replaceState(null, '', '/?mode=nope')
    const again = useConversation()
    expect(again.currentMode.value).toBe('chat')
    expect(new URLSearchParams(window.location.search).get('mode')).toBeNull()
  })

  it('does not restore the last transcript; migrates it into session history', () => {
    localStorage.setItem(
      'aca:messages',
      JSON.stringify([
        {
          id: 'u1',
          role: 'user',
          content: 'Hi',
          timestamp: 1,
          isStreaming: true,
        },
      ]),
    )
    const conv = useConversation()
    expect(conv.messages.value).toHaveLength(0)
    expect(conv.hasMessages.value).toBe(false)
    expect(conv.currentSessionId.value).toBeNull()
    expect(conv.sessions.value).toHaveLength(1)
    expect(conv.sessions.value[0].title).toBe('Hi')
    expect(conv.sessions.value[0].messages[0].isStreaming).toBe(false)
    expect(conv.sessions.value[0].messages[0].status).toBe('cancelled')
    expect(localStorage.getItem('aca:messages')).toBeNull()
  })

  it('starts a new empty chat even when session history already exists', () => {
    localStorage.setItem(
      'aca:sessions',
      JSON.stringify([
        {
          id: 's1',
          title: 'Earlier prompt',
          createdAt: 10,
          updatedAt: 20,
          messages: [
            {
              id: 'u1',
              role: 'user',
              content: 'Earlier prompt',
              timestamp: 10,
              status: 'complete',
            },
          ],
        },
      ]),
    )
    const conv = useConversation()
    expect(conv.messages.value).toEqual([])
    expect(conv.currentSessionId.value).toBeNull()
    expect(conv.sessions.value).toHaveLength(1)
    expect(conv.sessions.value[0].title).toBe('Earlier prompt')
  })

  it('reopens a known session from ?s= and writes the canonical param', () => {
    localStorage.setItem(
      'aca:sessions',
      JSON.stringify([
        {
          id: 's1',
          title: 'Earlier prompt',
          createdAt: 10,
          updatedAt: 20,
          messages: [
            {
              id: 'u1',
              role: 'user',
              content: 'Earlier prompt',
              timestamp: 10,
              status: 'complete',
            },
          ],
        },
      ]),
    )
    window.history.replaceState(null, '', '/?session=s1')
    const conv = useConversation()
    expect(conv.currentSessionId.value).toBe('s1')
    expect(conv.messages.value[0].content).toBe('Earlier prompt')
    expect(new URLSearchParams(window.location.search).get('s')).toBe('s1')
    expect(new URLSearchParams(window.location.search).get('session')).toBeNull()
  })

  it('ignores an unknown ?s= id and stays on new chat', () => {
    localStorage.setItem(
      'aca:sessions',
      JSON.stringify([
        {
          id: 's1',
          title: 'Earlier prompt',
          createdAt: 10,
          updatedAt: 20,
          messages: [
            {
              id: 'u1',
              role: 'user',
              content: 'Earlier prompt',
              timestamp: 10,
              status: 'complete',
            },
          ],
        },
      ]),
    )
    window.history.replaceState(null, '', '/?s=missing-id')
    const conv = useConversation()
    expect(conv.currentSessionId.value).toBeNull()
    expect(conv.messages.value).toEqual([])
    expect(new URLSearchParams(window.location.search).get('s')).toBeNull()
  })

  it('lets a known session stored mode win over URL mode and rewrites it', () => {
    localStorage.setItem(
      'aca:sessions',
      JSON.stringify([
        {
          id: 's1',
          title: 'Earlier prompt',
          createdAt: 10,
          updatedAt: 20,
          mode: 'blog',
          messages: [
            {
              id: 'u1',
              role: 'user',
              content: 'Earlier prompt',
              timestamp: 10,
              status: 'complete',
            },
          ],
        },
      ]),
    )
    localStorage.setItem('aca:mode', 'email')
    window.history.replaceState(null, '', '/?s=s1&mode=linkedin')
    const conv = useConversation()
    expect(conv.currentSessionId.value).toBe('s1')
    expect(conv.currentMode.value).toBe('blog')
    const params = new URLSearchParams(window.location.search)
    expect(params.get('s')).toBe('s1')
    expect(params.get('mode')).toBe('blog')
    expect(localStorage.getItem('aca:mode')).toBe('blog')
  })

  it('strips mode when opening a chat-mode session', () => {
    localStorage.setItem(
      'aca:sessions',
      JSON.stringify([
        {
          id: 's1',
          title: 'Earlier prompt',
          createdAt: 10,
          updatedAt: 20,
          mode: 'chat',
          messages: [
            {
              id: 'u1',
              role: 'user',
              content: 'Earlier prompt',
              timestamp: 10,
              status: 'complete',
            },
          ],
        },
      ]),
    )
    window.history.replaceState(null, '', '/?s=s1&mode=blog')
    const conv = useConversation()
    expect(conv.currentMode.value).toBe('chat')
    const params = new URLSearchParams(window.location.search)
    expect(params.get('s')).toBe('s1')
    expect(params.get('mode')).toBeNull()
  })

  it('uses URL mode when the session id is unknown', () => {
    localStorage.setItem(
      'aca:sessions',
      JSON.stringify([
        {
          id: 's1',
          title: 'Earlier prompt',
          createdAt: 10,
          updatedAt: 20,
          mode: 'email',
          messages: [
            {
              id: 'u1',
              role: 'user',
              content: 'Earlier prompt',
              timestamp: 10,
              status: 'complete',
            },
          ],
        },
      ]),
    )
    localStorage.setItem('aca:mode', 'outline')
    window.history.replaceState(null, '', '/?s=missing-id&mode=blog')
    const conv = useConversation()
    expect(conv.currentSessionId.value).toBeNull()
    expect(conv.currentMode.value).toBe('blog')
    const params = new URLSearchParams(window.location.search)
    expect(params.get('s')).toBeNull()
    expect(params.get('mode')).toBe('blog')
  })

  it('writes ?s= when a session is created and strips it on New chat', async () => {
    await succeedWith('ok')
    const conv = useConversation()
    await conv.send('Write a launch tweet')
    await nextTick()
    const id = conv.currentSessionId.value
    expect(id).toBeTruthy()
    expect(new URLSearchParams(window.location.search).get('s')).toBe(id)
    conv.startNewChat()
    expect(conv.currentSessionId.value).toBeNull()
    expect(new URLSearchParams(window.location.search).get('s')).toBeNull()
  })

  it('preserves s when changing mode and omits chat from the URL', async () => {
    await succeedWith('ok')
    const conv = useConversation()
    await conv.send('Write a launch tweet')
    await nextTick()
    const id = conv.currentSessionId.value
    expect(id).toBeTruthy()
    expect(new URLSearchParams(window.location.search).get('s')).toBe(id)
    expect(new URLSearchParams(window.location.search).get('mode')).toBeNull()

    conv.currentMode.value = 'blog'
    let params = new URLSearchParams(window.location.search)
    expect(params.get('s')).toBe(id)
    expect(params.get('mode')).toBe('blog')

    conv.currentMode.value = 'chat'
    params = new URLSearchParams(window.location.search)
    expect(params.get('s')).toBe(id)
    expect(params.get('mode')).toBeNull()
  })

  it('rewrites URL mode when opening a stored session', async () => {
    await succeedWith('ok')
    const conv = useConversation()
    conv.currentMode.value = 'blog'
    await conv.send('Write a launch tweet')
    await nextTick()
    const id = conv.currentSessionId.value as string
    expect(id).toBeTruthy()
    conv.startNewChat()
    conv.currentMode.value = 'linkedin'
    expect(new URLSearchParams(window.location.search).get('s')).toBeNull()
    expect(new URLSearchParams(window.location.search).get('mode')).toBe(
      'linkedin',
    )
    conv.openSession(id)
    expect(conv.currentMode.value).toBe('blog')
    const params = new URLSearchParams(window.location.search)
    expect(params.get('s')).toBe(id)
    expect(params.get('mode')).toBe('blog')
  })

  it('deleteSession of the current chat strips the session param', async () => {
    await succeedWith('ok')
    const conv = useConversation()
    await conv.send('Delete me')
    await nextTick()
    const doomed = conv.currentSessionId.value
    expect(new URLSearchParams(window.location.search).get('s')).toBe(doomed)
    conv.deleteSession(doomed as string)
    expect(conv.currentSessionId.value).toBeNull()
    expect(new URLSearchParams(window.location.search).get('s')).toBeNull()
  })

  it('saves the current chat into history on the first user message', async () => {
    await succeedWith('ok')
    const conv = useConversation()
    expect(conv.sessions.value).toHaveLength(0)
    await conv.send('Write a launch tweet')
    await nextTick()
    expect(conv.currentSessionId.value).toBeTruthy()
    expect(conv.sessions.value).toHaveLength(1)
    expect(conv.sessions.value[0].title).toContain('Write a launch tweet')
    const stored = JSON.parse(localStorage.getItem('aca:sessions') || '[]')
    expect(stored).toHaveLength(1)
    expect(stored[0].messages.some((m) => m.role === 'user')).toBe(true)
  })

  it('deleteSession removes one session, persists, and leaves others intact', async () => {
    await succeedWith('ok')
    const conv = useConversation()
    await conv.send('First thread')
    await nextTick()
    const firstId = conv.currentSessionId.value
    conv.startNewChat()
    await conv.send('Second thread')
    await nextTick()
    const secondId = conv.currentSessionId.value
    expect(conv.sessions.value).toHaveLength(2)

    conv.deleteSession(firstId)
    expect(conv.sessions.value.map((s) => s.id)).toEqual([secondId])
    expect(conv.currentSessionId.value).toBe(secondId)
    expect(conv.messages.value.some((m) => m.content === 'Second thread')).toBe(true)
    const stored = JSON.parse(localStorage.getItem('aca:sessions') || '[]')
    expect(stored).toHaveLength(1)
    expect(stored[0].id).toBe(secondId)
  })

  it('deleteSession of the current chat starts a fresh empty chat', async () => {
    await succeedWith('ok')
    const conv = useConversation()
    await conv.send('Keep other')
    await nextTick()
    conv.startNewChat()
    await conv.send('Delete me')
    await nextTick()
    const doomed = conv.currentSessionId.value
    expect(conv.sessions.value).toHaveLength(2)

    conv.deleteSession(doomed)
    expect(conv.messages.value).toEqual([])
    expect(conv.currentSessionId.value).toBeNull()
    expect(conv.sessions.value).toHaveLength(1)
    expect(conv.sessions.value[0].title).toContain('Keep other')
    const stored = JSON.parse(localStorage.getItem('aca:sessions') || '[]')
    expect(stored).toHaveLength(1)
    expect(stored[0].id).not.toBe(doomed)
  })

  it('renameSession trims, persists, and is ignored when empty', async () => {
    await succeedWith('ok')
    const conv = useConversation()
    await conv.send('Write a launch tweet')
    await nextTick()
    const id = conv.currentSessionId.value
    expect(id).toBeTruthy()
    expect(conv.sessions.value[0].title).toContain('Write a launch tweet')

    conv.renameSession(id as string, '   ')
    expect(conv.sessions.value[0].title).toContain('Write a launch tweet')
    expect(conv.sessions.value[0].titleUserSet).toBeFalsy()

    conv.renameSession(id as string, '')
    expect(conv.sessions.value[0].title).toContain('Write a launch tweet')
    expect(conv.sessions.value[0].titleUserSet).toBeFalsy()

    conv.renameSession(id as string, '  Launch copy  ')
    expect(conv.sessions.value[0].title).toBe('Launch copy')
    expect(conv.sessions.value[0].titleUserSet).toBe(true)
    const stored = JSON.parse(localStorage.getItem('aca:sessions') || '[]')
    expect(stored).toHaveLength(1)
    expect(stored[0].title).toBe('Launch copy')
    expect(stored[0].titleUserSet).toBe(true)
  })

  it('auto title still updates before rename; after rename more messages keep the user title', async () => {
    await succeedWith('ok')
    const conv = useConversation()
    await conv.send('Draft a slogan')
    await nextTick()
    expect(conv.sessions.value[0].title).toContain('Draft a slogan')

    await conv.send('Make it punchier')
    await nextTick()
    expect(conv.sessions.value[0].title).toContain('Draft a slogan')
    expect(conv.sessions.value[0].titleUserSet).toBeFalsy()

    const id = conv.currentSessionId.value as string
    conv.renameSession(id, 'Brand voice')
    expect(conv.sessions.value[0].title).toBe('Brand voice')

    await conv.send('One more turn')
    await nextTick()
    expect(conv.sessions.value[0].title).toBe('Brand voice')
    const stored = JSON.parse(localStorage.getItem('aca:sessions') || '[]')
    expect(stored[0].title).toBe('Brand voice')
    expect(stored[0].titleUserSet).toBe(true)
  })

  it('startNewChat clears the pane but keeps history, and openSession restores it', async () => {
    await succeedWith('reply')
    const conv = useConversation()
    await conv.send('Keep this thread')
    await nextTick()
    const id = conv.currentSessionId.value
    expect(id).toBeTruthy()
    expect(conv.messages.value.length).toBeGreaterThan(0)

    conv.startNewChat()
    expect(conv.messages.value).toEqual([])
    expect(conv.currentSessionId.value).toBeNull()
    expect(conv.sessions.value).toHaveLength(1)

    conv.openSession(id)
    expect(conv.currentSessionId.value).toBe(id)
    expect(conv.messages.value.some((m) => m.content === 'Keep this thread')).toBe(true)
    expect(conv.messages.value.some((m) => m.content === 'reply')).toBe(true)
  })

  it('treats Browser AI as configured without an API key', () => {
    const conv = useConversation()
    expect(conv.isBrowserProvider.value).toBe(true)
    expect(conv.isConfigured.value).toBe(true)
  })

  it('requires a key for Groq and a base URL for custom', () => {
    const conv = useConversation()
    conv.saveSettings({
      providerId: 'groq',
      model: 'llama-3.1-8b-instant',
      baseURL: '',
      apiKey: '',
    })
    expect(conv.isConfigured.value).toBe(false)

    conv.saveSettings({
      providerId: 'groq',
      model: 'llama-3.1-8b-instant',
      baseURL: '',
      apiKey: 'gsk_x',
    })
    expect(conv.isConfigured.value).toBe(true)

    conv.saveSettings({
      providerId: 'custom',
      model: 'llama3.2',
      baseURL: '',
      apiKey: '',
    })
    expect(conv.isConfigured.value).toBe(false)
  })

  it('blocks send when a cloud provider has no key and does not add messages', async () => {
    const conv = useConversation()
    conv.saveSettings({
      providerId: 'groq',
      model: 'llama-3.1-8b-instant',
      baseURL: '',
      apiKey: '',
    })
    await conv.send('Hello')
    expect(conv.messages.value).toHaveLength(0)
    expect(conv.needsApiKeySetup.value).toBe(true)
    expect(conv.setupRequestId.value).toBeGreaterThan(0)
    const firstNudge = conv.setupRequestId.value
    await conv.send('Hello again')
    expect(conv.setupRequestId.value).toBeGreaterThan(firstNudge)
    expect(conv.errorKind.value).toBe('auth')
    expect(conv.error.value).toMatch(/API key/)
    expect(llm.chatCompletion).not.toHaveBeenCalled()
  })

  it('blocks send when custom provider has no base URL or model', async () => {
    const conv = useConversation()
    conv.saveSettings({
      providerId: 'custom',
      model: 'llama3.2',
      baseURL: '',
      apiKey: '',
    })
    await conv.send('Hello')
    expect(conv.errorKind.value).toBe('not_found')
    expect(conv.needsApiKeySetup.value).toBe(true)

    conv.saveSettings({
      providerId: 'custom',
      model: '',
      baseURL: 'http://localhost:11434/v1',
      apiKey: '',
    })
    await conv.send('Hello')
    expect(conv.error.value).toMatch(/model/)
  })

  it('does nothing for empty input or while a request is already in flight', async () => {
    const conv = useConversation()
    await conv.send('   ')
    expect(llm.chatCompletion).not.toHaveBeenCalled()

    llm.isLoading.value = true
    await conv.send('Hello')
    expect(llm.chatCompletion).not.toHaveBeenCalled()

    llm.isLoading.value = false
    conv.isStreaming.value = true
    await conv.send('Hello')
    expect(llm.chatCompletion).not.toHaveBeenCalled()
  })

  it('sends to a custom local provider without an API key', async () => {
    await succeedWith('from ollama')
    const conv = useConversation()
    conv.saveSettings({
      providerId: 'custom',
      model: 'llama3.2',
      baseURL: 'http://localhost:11434/v1',
      apiKey: '',
    })
    await conv.send('hello local')
    expect(llm.chatCompletion).toHaveBeenCalled()
    expect(llm.chatCompletion.mock.calls[0][0].requireApiKey).toBe(false)
    expect(llm.chatCompletion.mock.calls[0][0].apiKey).toBe('')
    expect(conv.messages.value.at(-1)?.content).toBe('from ollama')
  })

  it('marks an empty model reply as an error so the user can retry', async () => {
    llm.chatCompletion.mockResolvedValue('')
    const conv = useConversation()
    await conv.send('hi')
    const assistant = conv.messages.value[1]
    expect(assistant.status).toBe('error')
    expect(assistant.isStreaming).toBe(false)
    expect(assistant.errorMessage).toMatch(/empty/i)
    expect(conv.errorKind.value).toBe('generic')
  })

  it('persists an in-flight reply so a refresh can retry', async () => {
    const conv = useConversation()
    conv.messages.value = [
      {
        id: 'u',
        role: 'user',
        content: 'hi',
        timestamp: 1,
        status: 'complete',
      },
      {
        id: 'a',
        role: 'assistant',
        content: 'part',
        timestamp: 2,
        isStreaming: true,
        status: 'streaming',
      },
    ]
    await nextTick()
    const raw = JSON.parse(localStorage.getItem('aca:messages') || '[]') as {
      role: string
      isStreaming?: boolean
      status?: string
      content?: string
    }[]
    const assistant = raw.find((m) => m.role === 'assistant')
    expect(assistant?.isStreaming).toBe(false)
    expect(assistant?.status).toBe('cancelled')
    expect(assistant?.content).toBe('part')
  })

  it('sends a browser chat turn, streams tokens, and marks the reply complete', async () => {
    await succeedWith('Hello there')
    const conv = useConversation()
    conv.input.value = '  Hi  '
    await conv.send()

    expect(conv.input.value).toBe('')
    expect(conv.messages.value).toHaveLength(2)
    expect(conv.messages.value[0]).toMatchObject({
      role: 'user',
      content: 'Hi',
      status: 'complete',
    })
    expect(conv.messages.value[1]).toMatchObject({
      role: 'assistant',
      content: 'Hello there',
      status: 'complete',
      isStreaming: false,
    })
    expect(conv.isStreaming.value).toBe(false)
    expect(conv.hasMessages.value).toBe(true)

    const payload = llm.chatCompletion.mock.calls[0][0]
    expect(payload.providerId).toBe('browser')
    expect(payload.baseURL).toBe('webllm://local')
    expect(payload.apiKey).toBe('')
    const roles = payload.messages.map((m: ChatApiMessage) => m.role)
    expect(roles[0]).toBe('system')
    expect(roles.at(-1)).toBe('user')
  })

  it('includes prior chat history but not studio-mode history', async () => {
    await succeedWith('ok')
    const conv = useConversation()
    conv.messages.value = [
      {
        id: 'old-u',
        role: 'user',
        content: 'earlier',
        timestamp: 1,
        isStreaming: false,
        status: 'complete',
      },
      {
        id: 'old-a',
        role: 'assistant',
        content: 'prior reply',
        timestamp: 2,
        isStreaming: false,
        status: 'complete',
      },
    ]

    await conv.send('next')
    const chatMsgs = llm.chatCompletion.mock.calls[0][0].messages as ChatApiMessage[]
    expect(chatMsgs.some((m) => m.content === 'earlier')).toBe(true)

    conv.currentMode.value = 'blog'
    await conv.send('Write a post')
    const blogMsgs = llm.chatCompletion.mock.calls[1][0].messages as ChatApiMessage[]
    expect(blogMsgs.filter((m) => m.role === 'user')).toHaveLength(1)
    expect(blogMsgs.some((m) => m.content === 'earlier')).toBe(false)
    expect(blogMsgs[0].role).toBe('system')
  })

  it('celebrates only the first successful reply', async () => {
    await succeedWith('first')
    const conv = useConversation()
    await conv.send('one')
    expect(burstConfetti).toHaveBeenCalledTimes(1)
    expect(conv.justUnlocked.value).toBe(true)
    expect(localStorage.getItem('aca:firstSuccessSeen')).toBe('1')

    await succeedWith('second')
    await conv.send('two')
    expect(burstConfetti).toHaveBeenCalledTimes(1)
  })

  it('keeps partial text and a cancelled status when generation is stopped', async () => {
    llm.chatCompletion.mockImplementation(async (opts: { onChunk?: (d: string) => void }) => {
      opts.onChunk?.('partial')
      throw new LLMCancelledError('partial')
    })
    const conv = useConversation()
    await conv.send('stop me')
    const assistant = conv.messages.value[1]
    expect(assistant.status).toBe('cancelled')
    expect(assistant.content).toBe('partial')
    expect(assistant.errorMessage).toMatch(/Partial reply kept/)
    expect(conv.error.value).toBeNull()
    expect(conv.errorKind.value).toBeNull()
  })

  it('records a cancelled empty reply', async () => {
    llm.chatCompletion.mockRejectedValue(new LLMCancelledError())
    const conv = useConversation()
    await conv.send('stop me')
    expect(conv.messages.value[1].errorMessage).toMatch(/Stopped before a reply/)
  })

  it('marks rate-limit failures and exposes a fallback model', async () => {
    const conv = useConversation()
    conv.saveSettings({
      providerId: 'groq',
      model: 'llama-3.3-70b-versatile',
      baseURL: '',
      apiKey: 'gsk_x',
    })
    llm.chatCompletion.mockRejectedValue(new LLMError('Rate limit reached', 429))

    await conv.send('hello')
    expect(conv.messages.value[1].status).toBe('rate_limit')
    expect(conv.errorKind.value).toBe('rate_limit')
    expect(conv.rateLimitFallback.value).toEqual({
      id: 'llama-3.1-8b-instant',
      label: 'Llama 3.1 8B Instant',
    })
  })

  it('switchToFallbackModel updates the model and retries the last user turn', async () => {
    const conv = useConversation()
    conv.saveSettings({
      providerId: 'groq',
      model: 'llama-3.3-70b-versatile',
      baseURL: '',
      apiKey: 'gsk_x',
    })
    llm.chatCompletion
      .mockRejectedValueOnce(new LLMError('too many requests', 429))
      .mockImplementationOnce(async (opts: { onChunk?: (d: string) => void }) => {
        opts.onChunk?.('lighter ok')
        return 'lighter ok'
      })

    await conv.send('retry me')
    expect(conv.rateLimitFallback.value?.id).toBe('llama-3.1-8b-instant')
    conv.switchToFallbackModel()
    await vi.waitFor(() => {
      expect(conv.messages.value.at(-1)?.content).toBe('lighter ok')
    })
    expect(llm.setModel).toHaveBeenCalledWith('llama-3.1-8b-instant')
    expect(conv.selectedModel.value).toBe('llama-3.1-8b-instant')
    expect(conv.rateLimitFallback.value).toBeNull()
    expect(llm.chatCompletion).toHaveBeenCalledTimes(2)
  })

  it('sets needsApiKeySetup on auth errors', async () => {
    llm.chatCompletion.mockRejectedValue(new LLMError('Invalid API key', 401))
    const conv = useConversation()
    conv.saveSettings({
      providerId: 'groq',
      model: 'llama-3.1-8b-instant',
      baseURL: '',
      apiKey: 'bad',
    })
    await conv.send('hi')
    expect(conv.errorKind.value).toBe('auth')
    expect(conv.needsApiKeySetup.value).toBe(true)
    expect(conv.messages.value[1].status).toBe('error')
  })

  it('regenerate drops trailing assistant turns and resends the last user message', async () => {
    await succeedWith('v1')
    const conv = useConversation()
    await conv.send('draft this')
    await succeedWith('v2')
    conv.regenerate()
    await vi.waitFor(() => {
      expect(conv.messages.value.at(-1)?.content).toBe('v2')
    })
    expect(conv.messages.value.filter((m) => m.role === 'user')).toHaveLength(1)
    expect(llm.chatCompletion).toHaveBeenCalledTimes(2)
  })

  it('does not regenerate while streaming', async () => {
    const conv = useConversation()
    conv.isStreaming.value = true
    conv.messages.value = [
      {
        id: 'u',
        role: 'user',
        content: 'x',
        timestamp: 1,
        status: 'complete',
      },
    ]
    conv.regenerate()
    expect(llm.chatCompletion).not.toHaveBeenCalled()
  })

  it('strips image payloads from persisted history', async () => {
    await succeedWith('seen')
    const image: Attachment = {
      id: 'att1',
      name: 'pic.png',
      mime: 'image/png',
      size: 10,
      kind: 'image',
      data: 'data:image/png;base64,AAAA',
      previewUrl: 'data:image/png;base64,AAAA',
    }
    const conv = useConversation()
    await conv.send('look', [image])
    await nextTick()
    const raw = JSON.parse(localStorage.getItem('aca:messages') || '[]') as {
      attachments?: Attachment[]
      isStreaming?: boolean
    }[]
    const storedUser = raw.find((m) => m.attachments?.length)
    expect(storedUser?.attachments?.[0].data).toBe('')
    expect(storedUser?.attachments?.[0].previewUrl).toBeUndefined()
    expect(raw.every((m) => !m.isStreaming)).toBe(true)
  })

  it('clearHistory wipes messages and storage', async () => {
    await succeedWith('bye')
    const conv = useConversation()
    await conv.send('hi')
    conv.clearHistory()
    expect(conv.messages.value).toEqual([])
    expect(localStorage.getItem('aca:messages')).toBeNull()
    expect(conv.hasMessages.value).toBe(false)
  })

  it('useBrowserProvider and useGroqWithKey update settings', () => {
    const conv = useConversation()
    conv.useGroqWithKey('  gsk_live  ')
    expect(conv.selectedProviderId.value).toBe('groq')
    expect(llm.setApiKey).toHaveBeenCalledWith('gsk_live')
    expect(conv.selectedModel.value).toBe('llama-3.1-8b-instant')

    conv.useBrowserProvider()
    expect(conv.selectedProviderId.value).toBe('browser')
    expect(conv.isBrowserProvider.value).toBe(true)
  })

  it('saveSettings does not wipe a stored key when switching to browser with an empty field', () => {
    const conv = useConversation()
    conv.saveSettings({
      providerId: 'browser',
      model: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
      baseURL: '',
      apiKey: '',
    })
    expect(llm.setApiKey).not.toHaveBeenCalled()
  })

  it('saveSettings does not wipe a stored key when connecting Ollama with an empty field', () => {
    const conv = useConversation()
    llm.setApiKey.mockClear()
    conv.saveSettings({
      providerId: 'custom',
      model: 'llama3.2',
      baseURL: 'http://localhost:11434/v1',
      apiKey: '',
    })
    expect(llm.setApiKey).not.toHaveBeenCalled()
  })

  it('preloadBrowserModel records WebGPU-style failures', async () => {
    llm.webllm.ensureEngine.mockRejectedValue(new Error('WebGPU is not available'))
    const conv = useConversation()
    await conv.preloadBrowserModel()
    expect(conv.errorKind.value).toBe('webgpu')
    expect(conv.error.value).toMatch(/WebGPU/)
  })

  it('export helpers include the current mode label', async () => {
    await succeedWith('body')
    const conv = useConversation()
    conv.currentMode.value = 'linkedin'
    await conv.send('post')
    const md = conv.getConversationMarkdown()
    expect(md).toContain('LinkedIn Post')
    expect(md).toContain('post')
    expect(md).toContain('body')
  })

  it('clearError resets banner state', async () => {
    llm.chatCompletion.mockRejectedValue(new LLMError('Rate limit reached', 429))
    const conv = useConversation()
    conv.saveSettings({
      providerId: 'groq',
      model: 'llama-3.3-70b-versatile',
      baseURL: '',
      apiKey: 'gsk_x',
    })
    await conv.send('hi')
    expect(conv.error.value).toBeTruthy()
    conv.clearError()
    expect(conv.error.value).toBeNull()
    expect(conv.errorKind.value).toBeNull()
    expect(conv.rateLimitFallback.value).toBeNull()
  })

  it('sends OpenRouter referer headers from the current origin', async () => {
    await succeedWith('ok')
    const conv = useConversation()
    conv.saveSettings({
      providerId: 'openrouter',
      model: 'meta-llama/llama-3.3-70b-instruct:free',
      baseURL: '',
      apiKey: 'sk-or-x',
    })
    await conv.send('hi')
    expect(llm.chatCompletion.mock.calls[0][0].extraHeaders).toMatchObject({
      'HTTP-Referer': window.location.origin,
      'X-Title': 'AI Content Assistant Portfolio Demo',
    })
  })
})
