import { beforeEach, describe, expect, it, vi } from 'vitest'

const demo = vi.hoisted(() => ({
  DEMO_API_KEY: '',
  DEMO_PROVIDER_ID: 'groq',
  DEMO_MODEL: 'llama-3.1-8b-instant',
  DEMO_BASE_URL: '',
}))

vi.mock('../config/demo', () => ({
  get DEMO_API_KEY() {
    return demo.DEMO_API_KEY
  },
  get DEMO_PROVIDER_ID() {
    return demo.DEMO_PROVIDER_ID
  },
  get DEMO_MODEL() {
    return demo.DEMO_MODEL
  },
  get DEMO_BASE_URL() {
    return demo.DEMO_BASE_URL
  },
  get hasDemoKey() {
    return Boolean(demo.DEMO_API_KEY)
  },
}))

const webllm = vi.hoisted(() => ({
  chatCompletion: vi.fn(),
  ensureEngine: vi.fn(),
  loadProgress: { value: 0 },
  loadStatus: { value: '' },
  friendlyLoadStatus: { value: '' },
  isReady: { value: false },
  isLoadingModel: { value: false },
  webGpuSupported: { value: true },
  loadedModelId: { value: null as string | null },
  lastLoadError: { value: null as string | null },
}))

vi.mock('./useWebLLM', () => ({
  DEFAULT_BROWSER_MODEL: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
  BROWSER_MODELS: [
    { id: 'SmolLM2-360M-Instruct-q4f16_1-MLC', label: 'SmolLM2 360M' },
  ],
  useWebLLM: () => webllm,
  getWebLLMProgress: () => webllm,
}))

import { LLMCancelledError, LLMError, useLLM } from './useLLM'

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function sseResponse(payloads: string[]) {
  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    start(controller) {
      for (const line of payloads) {
        controller.enqueue(encoder.encode(line))
      }
      controller.close()
    },
  })
  return new Response(stream, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
  })
}

describe('useLLM settings persistence', () => {
  beforeEach(() => {
    localStorage.clear()
    demo.DEMO_API_KEY = ''
    webllm.chatCompletion.mockReset()
  })

  it('defaults to Browser AI when no demo key or stored preference exists', () => {
    const llm = useLLM()
    expect(llm.getProviderId()).toBe('browser')
    expect(llm.getModel()).toBe('SmolLM2-360M-Instruct-q4f16_1-MLC')
    expect(llm.getApiKey()).toBe('')
    expect(llm.isUsingDemoKey()).toBe(false)
    expect(llm.hasDemoKey).toBe(false)
  })

  it('stores and clears an API key without keeping blanks', () => {
    const llm = useLLM()
    llm.setApiKey('  gsk_test  ')
    expect(llm.getStoredApiKey()).toBe('gsk_test')
    expect(llm.getApiKey()).toBe('gsk_test')
    llm.setApiKey('   ')
    expect(llm.getStoredApiKey()).toBe('')
    expect(localStorage.getItem('aca:apiKey')).toBeNull()
  })

  it('persists provider, model, and optional base URL', () => {
    const llm = useLLM()
    llm.setProviderId('groq')
    llm.setModel('llama-3.1-8b-instant')
    llm.setBaseURL(' https://api.groq.com/openai/v1 ')
    expect(llm.getProviderId()).toBe('groq')
    expect(llm.getModel()).toBe('llama-3.1-8b-instant')
    expect(llm.getBaseURL()).toBe('https://api.groq.com/openai/v1')
    llm.setBaseURL('  ')
    expect(llm.getBaseURL()).toBe('')
    expect(localStorage.getItem('aca:baseURL')).toBeNull()
  })

  it('uses the host demo key only for the demo provider', () => {
    demo.DEMO_API_KEY = 'gsk_demo'
    const llm = useLLM()
    expect(llm.getProviderId()).toBe('groq')
    expect(llm.getApiKey()).toBe('gsk_demo')
    expect(llm.isUsingDemoKey()).toBe(true)

    llm.setProviderId('browser')
    expect(llm.getApiKey()).toBe('')
    expect(llm.isUsingDemoKey()).toBe(false)

    llm.setProviderId('custom')
    expect(llm.getApiKey()).toBe('')
    expect(llm.isUsingDemoKey()).toBe(false)
  })

  it('prefers a stored user key over the host demo key', () => {
    demo.DEMO_API_KEY = 'gsk_demo'
    const llm = useLLM()
    llm.setProviderId('groq')
    llm.setApiKey('gsk_user')
    expect(llm.getApiKey()).toBe('gsk_user')
    expect(llm.isUsingDemoKey()).toBe(false)
  })
})

describe('useLLM.chatCompletion', () => {
  beforeEach(() => {
    localStorage.clear()
    demo.DEMO_API_KEY = ''
    webllm.chatCompletion.mockReset()
  })

  it('validates base URL, model, and API key for cloud providers', async () => {
    const llm = useLLM()
    const base = {
      messages: [{ role: 'user', content: 'hi' }],
      extraHeaders: undefined,
    }

    await expect(
      llm.chatCompletion({ ...base, model: 'm', baseURL: '', apiKey: 'k' }),
    ).rejects.toMatchObject({ name: 'LLMError', message: expect.stringMatching(/base URL/i) })

    await expect(
      llm.chatCompletion({
        ...base,
        model: '  ',
        baseURL: 'https://api.groq.com/openai/v1',
        apiKey: 'k',
      }),
    ).rejects.toMatchObject({ message: expect.stringMatching(/model/i) })

    await expect(
      llm.chatCompletion({
        ...base,
        model: 'llama-3.1-8b-instant',
        baseURL: 'https://api.groq.com/openai/v1',
        apiKey: '',
      }),
    ).rejects.toMatchObject({ message: expect.stringMatching(/API key/i) })
  })

  it('posts non-streaming completions and returns the assistant text', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ choices: [{ message: { content: 'Done' } }] }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const llm = useLLM()

    const text = await llm.chatCompletion({
      messages: [{ role: 'user', content: 'hi' }],
      model: 'llama-3.1-8b-instant',
      baseURL: 'https://api.groq.com/openai/v1/',
      apiKey: 'gsk_test',
    })

    expect(text).toBe('Done')
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.groq.com/openai/v1/chat/completions',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer gsk_test',
          'Content-Type': 'application/json',
        }),
      }),
    )
    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string)
    expect(body.stream).toBe(false)
    expect(body.model).toBe('llama-3.1-8b-instant')
    expect(llm.isLoading.value).toBe(false)
  })

  it('allows local endpoints without an API key and omits Authorization', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ choices: [{ message: { content: 'local' } }] }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const llm = useLLM()
    const text = await llm.chatCompletion({
      messages: [{ role: 'user', content: 'hi' }],
      model: 'llama3.2',
      baseURL: 'http://localhost:11434/v1',
      apiKey: '',
      providerId: 'custom',
      requireApiKey: false,
    })
    expect(text).toBe('local')
    const headers = fetchMock.mock.calls[0][1].headers as Record<string, string>
    expect(headers.Authorization).toBeUndefined()
  })

  it('parses SSE deltas and forwards chunks', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        sseResponse([
          'data: {"choices":[{"delta":{"content":"Hel"}}]}\n',
          'data: {"choices":[{"delta":{"content":"lo"}}]}\n',
          'data: [DONE]\n',
          'not-data: ignore\n',
          'data: {not-json\n',
        ]),
      ),
    )
    const onChunk = vi.fn()
    const llm = useLLM()
    const text = await llm.chatCompletion({
      messages: [{ role: 'user', content: 'hi' }],
      model: 'm',
      baseURL: 'https://api.example.com/v1',
      apiKey: 'k',
      onChunk,
    })
    expect(text).toBe('Hello')
    expect(onChunk.mock.calls.map((c) => c[0])).toEqual(['Hel', 'lo'])
  })

  it('maps HTTP error statuses to user-facing LLMError messages', async () => {
    const llm = useLLM()
    const call = (status: number, body: unknown = {}) => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(body, status)))
      return llm.chatCompletion({
        messages: [{ role: 'user', content: 'hi' }],
        model: 'm',
        baseURL: 'https://api.example.com/v1',
        apiKey: 'k',
      })
    }

    await expect(call(401)).rejects.toBeInstanceOf(LLMError)
    await expect(call(401)).rejects.toMatchObject({
      status: 401,
      message: expect.stringMatching(/Invalid API key/),
    })
    await expect(call(429)).rejects.toMatchObject({
      status: 429,
      message: expect.stringMatching(/Rate limit/),
    })
    await expect(call(404)).rejects.toMatchObject({
      status: 404,
      message: expect.stringMatching(/not found/i),
    })
    await expect(call(500, { error: { message: 'upstream exploded' } })).rejects.toMatchObject({
      message: 'upstream exploded',
    })
  })

  it('wraps TypeError as a CORS/network LLMError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const llm = useLLM()
    await expect(
      llm.chatCompletion({
        messages: [{ role: 'user', content: 'hi' }],
        model: 'm',
        baseURL: 'https://api.example.com/v1',
        apiKey: 'k',
      }),
    ).rejects.toMatchObject({
      name: 'LLMError',
      message: expect.stringMatching(/Network error/),
    })
  })

  it('routes browser provider calls through WebLLM', async () => {
    webllm.chatCompletion.mockResolvedValue('on-device')
    const onChunk = vi.fn()
    const llm = useLLM()
    const text = await llm.chatCompletion({
      messages: [{ role: 'user', content: 'hi' }],
      model: '',
      baseURL: 'webllm://local',
      apiKey: '',
      providerId: 'browser',
      onChunk,
    })
    expect(text).toBe('on-device')
    expect(webllm.chatCompletion).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
        onChunk,
      }),
    )
  })

  it('converts WebLLM abort into LLMCancelledError', async () => {
    webllm.chatCompletion.mockRejectedValue(new DOMException('Aborted', 'AbortError'))
    const llm = useLLM()
    await expect(
      llm.chatCompletion({
        messages: [{ role: 'user', content: 'hi' }],
        model: 'm',
        baseURL: 'webllm://local',
        apiKey: '',
        providerId: 'browser',
      }),
    ).rejects.toBeInstanceOf(LLMCancelledError)
  })

  it('stop() aborts an in-flight cloud request', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((_url: string, init: RequestInit) => {
        return new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'))
          })
        })
      }),
    )
    const llm = useLLM()
    const pending = llm.chatCompletion({
      messages: [{ role: 'user', content: 'hi' }],
      model: 'm',
      baseURL: 'https://api.example.com/v1',
      apiKey: 'k',
      onChunk: () => {},
    })
    llm.stop()
    await expect(pending).rejects.toBeInstanceOf(LLMCancelledError)
    expect(llm.isLoading.value).toBe(false)
  })
})
