import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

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
    constructor() {
      super('Generation stopped')
      this.name = 'LLMCancelledError'
    }
  }

  const stored = {
    apiKey: '',
    providerId: 'browser',
    model: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
    baseURL: '',
  }

  const llm = {
    isLoading: { value: false },
    error: { value: null as string | null },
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
      isReady: { value: false },
      isLoadingModel: { value: false },
      loadProgress: { value: 0 },
      loadStatus: { value: '' },
      friendlyLoadStatus: { value: '' },
      webGpuSupported: { value: false },
      ensureEngine: vi.fn().mockResolvedValue({}),
    },
    stored,
  }

  return { llm, LLMError, LLMCancelledError }
})

vi.mock('./composables/useLLM', () => ({
  LLMError,
  LLMCancelledError,
  useLLM: () => llm,
}))

vi.mock('./utils/confetti', () => ({
  burstConfetti: vi.fn(),
}))

import App from './App.vue'

function mountApp() {
  return mount(App, { attachTo: document.body })
}

function composerValue(wrapper: ReturnType<typeof mountApp>) {
  return (wrapper.get('textarea').element as HTMLTextAreaElement).value
}

function seedSession() {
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
            isStreaming: false,
            status: 'complete',
          },
        ],
      },
    ]),
  )
}


function setSearch(search: string) {
  const path = window.location.pathname || '/'
  const next = search
    ? path + (search.startsWith('?') ? search : '?' + search)
    : path
  window.history.replaceState(null, '', next)
}

function sessionQuery() {
  return new URLSearchParams(window.location.search).get('s')
}

function settingsDialog() {
  return document.querySelector('[role="dialog"]')
}

function closeSettingsButton() {
  return document.querySelector('[aria-label="Close settings"]')
}

describe('App composer draft', () => {
  it('restores a typed draft after remount', async () => {
    const wrapper = mountApp()
    await wrapper.get('textarea').setValue('half typed prompt')
    expect(localStorage.getItem('aca:draft:new')).toBe('half typed prompt')
    wrapper.unmount()

    const again = mountApp()
    await nextTick()
    expect(composerValue(again)).toBe('half typed prompt')
  })

  it('clears the session draft after a successful send', async () => {
    llm.chatCompletion.mockImplementation(
      async (opts: { onChunk?: (d: string) => void }) => {
        opts.onChunk?.('ok')
        return 'ok'
      },
    )
    const wrapper = mountApp()
    await wrapper.get('textarea').setValue('ship this')
    expect(localStorage.getItem('aca:draft:new')).toBe('ship this')
    await wrapper.get('[aria-label="Send message"]').trigger('click')
    await nextTick()
    expect(composerValue(wrapper)).toBe('')
    expect(localStorage.getItem('aca:draft:new')).toBeNull()

    wrapper.unmount()
    const again = mountApp()
    await nextTick()
    expect(composerValue(again)).toBe('')
  })

  it('loads the other session draft when switching chats', async () => {
    seedSession()
    localStorage.setItem('aca:draft:new', 'new chat draft')
    localStorage.setItem('aca:draft:s1', 'session one draft')

    const wrapper = mountApp()
    await nextTick()
    expect(composerValue(wrapper)).toBe('new chat draft')

    const sessionBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Earlier prompt'))
    expect(sessionBtn).toBeTruthy()
    await sessionBtn?.trigger('click')
    await nextTick()
    expect(composerValue(wrapper)).toBe('session one draft')

    const newChat = wrapper
      .findAll('button')
      .find((b) => b.text().includes('New chat'))
    await newChat?.trigger('click')
    await nextTick()
    expect(composerValue(wrapper)).toBe('new chat draft')
  })
})

describe('App session URL', () => {
  it('remount with ?s= opens that session', async () => {
    seedSession()
    setSearch('?s=s1')
    const wrapper = mountApp()
    await nextTick()
    expect(sessionQuery()).toBe('s1')
    const open = wrapper
      .findAll('button')
      .find(
        (b) =>
          b.text().includes('Earlier prompt') &&
          b.attributes('aria-current') === 'page',
      )
    expect(open).toBeTruthy()
    const newChat = wrapper
      .findAll('button')
      .find((b) => b.text().includes('New chat'))
    expect(newChat?.attributes('aria-current')).not.toBe('page')
  })

  it('bare URL stays new chat even if sessions exist', async () => {
    seedSession()
    setSearch('')
    const wrapper = mountApp()
    await nextTick()
    expect(sessionQuery()).toBeNull()
    expect(window.location.search).toBe('')
    const newChat = wrapper
      .findAll('button')
      .find((b) => b.text().includes('New chat'))
    expect(newChat?.attributes('aria-current')).toBe('page')
    const open = wrapper
      .findAll('button')
      .find(
        (b) =>
          b.text().includes('Earlier prompt') &&
          b.attributes('aria-current') === 'page',
      )
    expect(open).toBeFalsy()
  })

  it('New chat strips the session param', async () => {
    seedSession()
    setSearch('?s=s1')
    const wrapper = mountApp()
    await nextTick()
    expect(sessionQuery()).toBe('s1')
    const newChat = wrapper
      .findAll('button')
      .find((b) => b.text().includes('New chat'))
    await newChat?.trigger('click')
    await nextTick()
    expect(sessionQuery()).toBeNull()
    expect(window.location.search).toBe('')
    expect(newChat?.attributes('aria-current')).toBe('page')
  })

  it('unknown session id is ignored and stays on new chat', async () => {
    seedSession()
    setSearch('?s=missing-id')
    const wrapper = mountApp()
    await nextTick()
    expect(sessionQuery()).toBeNull()
    const newChat = wrapper
      .findAll('button')
      .find((b) => b.text().includes('New chat'))
    expect(newChat?.attributes('aria-current')).toBe('page')
  })

  it('opening a recent chat from the sidebar updates the param', async () => {
    seedSession()
    const wrapper = mountApp()
    await nextTick()
    expect(sessionQuery()).toBeNull()
    const sessionBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Earlier prompt'))
    await sessionBtn?.trigger('click')
    await nextTick()
    expect(sessionQuery()).toBe('s1')
  })
})

describe('App settings URL', () => {
  it('opens Settings from ?settings=1', async () => {
    setSearch('?settings=1')
    mountApp()
    await vi.waitFor(() => {
      expect(settingsDialog()).toBeTruthy()
    })
    expect(closeSettingsButton()).toBeTruthy()
    expect(new URLSearchParams(window.location.search).get('settings')).toBe(
      '1',
    )
  })

  it('focuses groq from ?settings=groq', async () => {
    setSearch('?settings=groq')
    mountApp()
    await vi.waitFor(() => {
      expect(settingsDialog()).toBeTruthy()
    })
    const groq = document.querySelector(
      'input[name="provider"][value="groq"]',
    ) as HTMLInputElement | null
    expect(groq).toBeTruthy()
    expect(groq?.checked).toBe(true)
    expect(new URLSearchParams(window.location.search).get('settings')).toBe(
      'groq',
    )
  })

  it('close strips settings and keeps s and mode', async () => {
    seedSession()
    setSearch('?s=s1&mode=blog&settings=1')
    mountApp()
    await vi.waitFor(() => {
      expect(settingsDialog()).toBeTruthy()
    })
    closeSettingsButton()?.dispatchEvent(
      new MouseEvent('click', { bubbles: true }),
    )
    await vi.waitFor(() => {
      expect(settingsDialog()).toBeNull()
    })
    const params = new URLSearchParams(window.location.search)
    expect(params.get('settings')).toBeNull()
    expect(params.get('s')).toBe('s1')
    expect(params.get('mode')).toBe('blog')
  })

  it('ignores invalid settings junk and stays closed', async () => {
    setSearch('?s=s1&settings=!!!')
    seedSession()
    const wrapper = mountApp()
    await nextTick()
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    const params = new URLSearchParams(window.location.search)
    expect(params.get('settings')).toBe('!!!')
    expect(params.get('s')).toBe('s1')
  })

  it('Copy conversation omits the settings param', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    seedSession()
    setSearch('?s=s1&mode=blog&settings=groq')
    const wrapper = mountApp()
    await nextTick()
    const copyBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Copy conversation'))
    expect(copyBtn).toBeTruthy()
    await copyBtn?.trigger('click')
    await nextTick()
    expect(writeText).toHaveBeenCalled()
    const copiedText = String(writeText.mock.calls[0]?.[0] || '')
    const lastLine = copiedText.trim().split('\n').pop() || ''
    expect(lastLine).toBe('/?s=s1&mode=blog')
    expect(copiedText).not.toContain('settings')
  })

  it('openSettings writes settings=1 and Groq CTA writes settings=groq', async () => {
    const wrapper = mountApp()
    await nextTick()
    const settingsBtn = wrapper
      .findAll('button')
      .find((b) => b.text().trim() === 'Settings')
    expect(settingsBtn).toBeTruthy()
    await settingsBtn?.trigger('click')
    await nextTick()
    expect(new URLSearchParams(window.location.search).get('settings')).toBe(
      '1',
    )
    await vi.waitFor(() => {
      expect(settingsDialog()).toBeTruthy()
    })
    closeSettingsButton()?.dispatchEvent(
      new MouseEvent('click', { bubbles: true }),
    )
    await vi.waitFor(() => {
      expect(settingsDialog()).toBeNull()
    })
    const groqCta = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Free cloud key'))
    expect(groqCta).toBeTruthy()
    await groqCta?.trigger('click')
    await nextTick()
    expect(new URLSearchParams(window.location.search).get('settings')).toBe(
      'groq',
    )
    await vi.waitFor(() => {
      expect(settingsDialog()).toBeTruthy()
    })
    const groq = document.querySelector(
      'input[name="provider"][value="groq"]',
    ) as HTMLInputElement | null
    expect(groq?.checked).toBe(true)
  })
})
