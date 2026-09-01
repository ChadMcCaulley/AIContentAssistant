import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { PROVIDER_PRESETS } from '../data/templates'
import SettingsModal from './SettingsModal.vue'

vi.mock('../utils/ollama', () => ({
  probeOllama: vi.fn().mockResolvedValue({ ok: false, models: [] }),
}))

import { probeOllama } from '../utils/ollama'

function mountSettings(props: Record<string, unknown> = {}) {
  return mount(SettingsModal, {
    attachTo: document.body,
    props: {
      open: true,
      providers: PROVIDER_PRESETS,
      currentProviderId: 'browser',
      currentModel: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
      currentBaseUrl: '',
      apiKey: '',
      usingDemoKey: false,
      webGpuSupported: true,
      ...props,
    },
  })
}

function saveButton() {
  return Array.from(document.querySelectorAll('button')).find((b) =>
    b.textContent?.includes('Save & connect'),
  )
}

describe('SettingsModal', () => {
  it('saves Browser AI without requiring a key', async () => {
    const wrapper = mountSettings()
    saveButton()?.click()
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('save')?.[0]?.[0]).toMatchObject({
      providerId: 'browser',
      model: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
    })
    expect(wrapper.emitted('update:open')?.[0]).toEqual([false])
  })

  it('requires an API key for Groq when no host demo key exists', async () => {
    const wrapper = mountSettings({
      currentProviderId: 'groq',
      currentModel: 'llama-3.1-8b-instant',
      apiKey: '',
    })
    saveButton()?.click()
    await wrapper.vm.$nextTick()
    expect(document.body.textContent).toMatch(/API key is required/)
    expect(wrapper.emitted('save')).toBeUndefined()
  })

  it('requires a base URL and model for the custom provider', async () => {
    const wrapper = mountSettings({
      currentProviderId: 'custom',
      currentModel: 'llama3.2',
      currentBaseUrl: '',
    })
    saveButton()?.click()
    await wrapper.vm.$nextTick()
    expect(document.body.textContent).toMatch(/base URL/)

    const ollama = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Ollama (local)'),
    )
    ollama?.click()
    await wrapper.vm.$nextTick()
    const url = document.querySelector('#settings-base-url') as HTMLInputElement
    expect(url.value).toBe('http://localhost:11434/v1')
  })

  it('emits use-browser from the default card', async () => {
    const wrapper = mountSettings()
    const card = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('No signup'),
    )
    card?.click()
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('use-browser')).toBeTruthy()
    expect(wrapper.emitted('update:open')?.[0]).toEqual([false])
  })

  it('closes on Escape and probes Ollama when opened', async () => {
    const wrapper = mountSettings({ open: false })
    expect(probeOllama).toHaveBeenCalled()
    await wrapper.setProps({ open: true })
    await wrapper.vm.$nextTick()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false])
  })

  it('enables one-click Ollama when the probe succeeds', async () => {
    vi.mocked(probeOllama).mockResolvedValueOnce({
      ok: true,
      models: ['llama3.2:latest'],
    })
    const wrapper = mountSettings({ open: true })
    await vi.waitFor(() => {
      expect(document.body.textContent).toMatch(/detected/)
    })
    const ollamaCard = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Use local server'),
    )
    expect(ollamaCard).toBeTruthy()
    ollamaCard?.click()
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('save')?.[0]?.[0]).toMatchObject({
      providerId: 'custom',
      baseURL: 'http://localhost:11434/v1',
      model: 'llama3.2:latest',
    })
    expect(wrapper.emitted('update:open')?.[0]).toEqual([false])
  })
})
