import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import { blogTemplate, chatTemplate, makeMessage } from '../test/fixtures'
import MessageList from './MessageList.vue'

function mountList(props: Record<string, unknown> = {}) {
  return mount(MessageList, {
    props: {
      messages: [],
      currentTemplate: chatTemplate,
      isStreaming: false,
      isConfigured: true,
      isBrowser: true,
      webGpuSupported: true,
      ...props,
    },
    attachTo: document.body,
  })
}

describe('MessageList', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('renders the empty-state title and starter chips', () => {
    const wrapper = mountList()
    expect(wrapper.text()).toContain('What do you want to create?')
    expect(wrapper.text()).toContain('Hook ideas')
    expect(wrapper.text()).toContain('Try a starter')
  })

  it('uses the studio template name and description when not in chat', () => {
    const wrapper = mountList({ currentTemplate: blogTemplate })
    expect(wrapper.text()).toContain('Blog Post')
    expect(wrapper.text()).toContain(blogTemplate.description)
  })

  it('opens settings instead of sending when a starter is used before setup', async () => {
    const wrapper = mountList({ isConfigured: false })
    expect(wrapper.text()).toContain('Try without signup')
    const starter = wrapper.findAll('button').find((b) => b.text().includes('Hook ideas'))
    await starter?.trigger('click')
    expect(wrapper.emitted('open-settings')).toBeTruthy()
    expect(wrapper.emitted('send-prompt')).toBeUndefined()
  })

  it('sends a starter prompt when configured', async () => {
    const wrapper = mountList({ isConfigured: true })
    const starter = wrapper.findAll('button').find((b) => b.text().includes('Hook ideas'))
    await starter?.trigger('click')
    expect(wrapper.emitted('send-prompt')?.[0]?.[0]).toMatch(/opening hooks/)
  })

  it('offers Browser AI and cloud-key paths when not configured', async () => {
    const wrapper = mountList({ isConfigured: false })
    await wrapper.get('button.btn-primary').trigger('click')
    expect(wrapper.emitted('use-browser')).toBeTruthy()
    await wrapper.get('button.btn-ghost').trigger('click')
    expect(wrapper.emitted('open-settings')).toBeTruthy()
  })

  it('warns when WebGPU is missing on Browser AI', async () => {
    const wrapper = mountList({
      isConfigured: true,
      isBrowser: true,
      webGpuSupported: false,
    })
    expect(wrapper.text()).toContain('WebGPU not detected')
    await wrapper.get('button.btn-primary').trigger('click')
    expect(wrapper.emitted('open-settings')).toBeTruthy()
  })

  it('can preload the on-device model', async () => {
    const wrapper = mountList({ isConfigured: true, isBrowser: true })
    const preload = wrapper.findAll('button').find((b) => b.text().includes('Download model now'))
    await preload?.trigger('click')
    expect(wrapper.emitted('preload-model')).toBeTruthy()
  })

  it('offers retry when the last turn is an unanswered user message', () => {
    const wrapper = mountList({
      messages: [makeMessage({ id: 'u', role: 'user', content: 'Hello' })],
    })
    expect(wrapper.text()).toContain('Retry')
  })


  it('keeps sample outputs collapsed so the first-run breakdown stays short', () => {
    const wrapper = mountList()
    expect(wrapper.text()).toContain('Browse sample outputs')
    expect(wrapper.findComponent({ name: 'SampleGallery' }).exists()).toBe(false)
    expect(localStorage.getItem('aca:showSamples')).toBeNull()
  })

  it('restores an open sample gallery from localStorage', () => {
    localStorage.setItem('aca:showSamples', '1')
    const wrapper = mountList()
    expect(wrapper.text()).toContain('Hide sample outputs')
    expect(wrapper.findComponent({ name: 'SampleGallery' }).exists()).toBe(true)
  })

  it('writes sample gallery open state to localStorage on toggle', async () => {
    const wrapper = mountList()
    const browse = wrapper.findAll('button').find((b) =>
      b.text().includes('Browse sample outputs'),
    )
    await browse?.trigger('click')
    expect(localStorage.getItem('aca:showSamples')).toBe('1')
    expect(wrapper.findComponent({ name: 'SampleGallery' }).exists()).toBe(true)
    const hide = wrapper.findAll('button').find((b) =>
      b.text().includes('Hide sample outputs'),
    )
    await hide?.trigger('click')
    expect(localStorage.getItem('aca:showSamples')).toBeNull()
    expect(wrapper.findComponent({ name: 'SampleGallery' }).exists()).toBe(false)
  })

  it('uses an arrow glyph on starter chips', () => {
    const wrapper = mountList()
    expect(wrapper.text()).toContain('\u2192')
    expect(wrapper.text()).not.toContain('->')
  })

  it('renders conversation messages in a live log', () => {
    const wrapper = mountList({
      messages: [
        makeMessage({ id: 'u', role: 'user', content: 'Hello' }),
        makeMessage({
          id: 'a',
          role: 'assistant',
          content: 'Hi there',
          status: 'complete',
        }),
      ],
    })
    expect(wrapper.get('[role="log"]').attributes('aria-label')).toBe('Conversation')
    expect(wrapper.text()).toContain('Hello')
    expect(wrapper.text()).toContain('Hi there')
    expect(wrapper.text()).not.toContain('What do you want to create?')
  })
})
