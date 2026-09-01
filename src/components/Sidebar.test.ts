import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { CONTENT_TEMPLATES } from '../data/templates'
import { makeMessage } from '../test/fixtures'
import Sidebar from './Sidebar.vue'

function mountSidebar(props: Record<string, unknown> = {}) {
  return mount(Sidebar, {
    attachTo: document.body,
    props: {
      mode: 'chat',
      templates: CONTENT_TEMPLATES,
      providerName: 'Browser AI (no API key)',
      modelName: 'SmolLM2 360M',
      open: false,
      canExport: false,
      ...props,
    },
  })
}

describe('Sidebar', () => {
  it('emits mode changes and closes the mobile drawer', async () => {
    const wrapper = mountSidebar({ open: true })
    const blog = wrapper.findAll('button').find((b) => b.text().includes('Blog Post'))
    await blog?.trigger('click')
    expect(wrapper.emitted('update:mode')?.[0]).toEqual(['blog'])
    expect(wrapper.emitted('update:open')?.[0]).toEqual([false])
  })

  it('disables export until there are messages', async () => {
    const wrapper = mountSidebar({ canExport: false })
    const exportBtn = wrapper.findAll('button').find((b) => b.text().includes('Export as Markdown'))
    expect(exportBtn?.attributes('disabled')).toBeDefined()
    await wrapper.setProps({ canExport: true })
    await exportBtn?.trigger('click')
    expect(wrapper.emitted('export')).toBeTruthy()
  })

  it('shows Copy conversation disabled when there are no messages', () => {
    const wrapper = mountSidebar({ canExport: false })
    const copyBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Copy conversation'))
    expect(copyBtn).toBeTruthy()
    expect(copyBtn?.attributes('disabled')).toBeDefined()
  })

  it('copies the conversation and shows Copied when there are messages', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    const wrapper = mountSidebar({
      canExport: true,
      messages: [
        makeMessage({ role: 'user', content: 'Write a launch tweet' }),
        makeMessage({
          id: 'msg-2',
          role: 'assistant',
          content: 'Ship it today',
          status: 'complete',
        }),
      ],
    })
    const copyBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Copy conversation'))
    expect(copyBtn).toBeTruthy()
    expect(copyBtn?.attributes('disabled')).toBeUndefined()
    await copyBtn?.trigger('click')
    await wrapper.vm.$nextTick()
    expect(writeText).toHaveBeenCalled()
    const copiedText = String(writeText.mock.calls[0]?.[0] || '')
    expect(copiedText).toContain('Write a launch tweet')
    expect(copiedText).toContain('Ship it today')
    expect(copiedText).not.toContain('?s=')
    expect(copiedText.split('\n')[0]).toContain('\u00B7')
    expect(copiedText.split('\n')[0]).not.toMatch(/\uFFFD/)
    expect(copyBtn?.text()).toBe('Copied')
    expect(wrapper.emitted('copy-conversation')).toBeTruthy()
  })

  it('appends path-only s= when currentSessionId is set', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    const wrapper = mountSidebar({
      canExport: true,
      currentSessionId: 'sess-42',
      messages: [
        makeMessage({ role: 'user', content: 'Write a launch tweet' }),
        makeMessage({
          id: 'msg-2',
          role: 'assistant',
          content: 'Ship it today',
          status: 'complete',
        }),
      ],
    })
    const copyBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Copy conversation'))
    await copyBtn?.trigger('click')
    await wrapper.vm.$nextTick()
    const copiedText = String(writeText.mock.calls[0]?.[0] || '')
    expect(copiedText).toContain('s=')
    expect(copiedText).toContain('?s=sess-42')
    expect(copiedText).not.toMatch(/^https?:\/\//m)
    const lastLine = copiedText.trim().split('\n').pop() || ''
    expect(lastLine).toContain('s=sess-42')
    expect(lastLine).not.toContain('mode=')
    expect(copiedText.split('\n')[0]).toContain('\u00B7')
    expect(copiedText.split('\n')[0]).not.toMatch(/\uFFFD/)
  })

  it('appends path-only mode= on new chat copy when mode is not chat', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    const wrapper = mountSidebar({
      canExport: true,
      mode: 'blog',
      currentSessionId: null,
      messages: [
        makeMessage({ role: 'user', content: 'Write a launch tweet' }),
        makeMessage({
          id: 'msg-2',
          role: 'assistant',
          content: 'Ship it today',
          status: 'complete',
        }),
      ],
    })
    const copyBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Copy conversation'))
    await copyBtn?.trigger('click')
    await wrapper.vm.$nextTick()
    const copiedText = String(writeText.mock.calls[0]?.[0] || '')
    const lastLine = copiedText.trim().split('\n').pop() || ''
    expect(lastLine).toBe('/?mode=blog')
    expect(copiedText).not.toContain('s=')
    expect(copiedText).not.toMatch(/^https?:\/\//m)
    expect(copiedText.split('\n')[0]).toContain('\u00B7')
    expect(copiedText.split('\n')[0]).not.toMatch(/\uFFFD/)
  })

  it('appends s and mode on copy when a session is open in a non-chat mode', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    const wrapper = mountSidebar({
      canExport: true,
      mode: 'blog',
      currentSessionId: 'abc',
      messages: [
        makeMessage({ role: 'user', content: 'Write a launch tweet' }),
        makeMessage({
          id: 'msg-2',
          role: 'assistant',
          content: 'Ship it today',
          status: 'complete',
        }),
      ],
    })
    const copyBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Copy conversation'))
    await copyBtn?.trigger('click')
    await wrapper.vm.$nextTick()
    const copiedText = String(writeText.mock.calls[0]?.[0] || '')
    const lastLine = copiedText.trim().split('\n').pop() || ''
    expect(lastLine).toBe('/?s=abc&mode=blog')
    expect(lastLine).not.toContain('settings')
    expect(copiedText).not.toContain('settings=')
    expect(copiedText).not.toMatch(/^https?:\/\//m)
    expect(copiedText.split('\n')[0]).toContain('\u00B7')
    expect(copiedText.split('\n')[0]).not.toMatch(/\uFFFD/)
  })

  it('asks for confirmation before clearing the conversation', async () => {
    const wrapper = mountSidebar()
    const clear = wrapper.findAll('button').find((b) => b.text() === 'Clear conversation')
    await clear?.trigger('click')
    await wrapper.vm.$nextTick()
    expect(document.body.textContent).toContain('This cannot be undone')
    const confirm = Array.from(
      document.querySelectorAll('[role="dialog"] button'),
    ).find((b) => b.textContent?.includes('Clear conversation'))
    confirm?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('clear')).toBeTruthy()
  })

  it('opens settings from the provider row', async () => {
    const wrapper = mountSidebar()
    const provider = wrapper.get('[aria-label^="Change provider"]')
    await provider.trigger('click')
    expect(wrapper.emitted('open-settings')).toBeTruthy()
  })


  it('emits new-chat from the New chat control', async () => {
    const wrapper = mountSidebar({ currentSessionId: null, sessions: [] })
    const neu = wrapper.findAll('button').find((b) => b.text().includes('New chat'))
    expect(neu).toBeTruthy()
    await neu?.trigger('click')
    expect(wrapper.emitted('new-chat')).toBeTruthy()
  })

  it('shows a delete control that does not open the session', async () => {
    const wrapper = mountSidebar({
      currentSessionId: null,
      sessions: [
        {
          id: 's1',
          title: 'Write a launch tweet',
          createdAt: Date.now(),
          updatedAt: Date.now(),
          messages: [],
        },
      ],
    })
    const del = wrapper.get('[aria-label="Delete Write a launch tweet"]')
    await del.trigger('click')
    expect(wrapper.emitted('open-session')).toBeFalsy()
    expect(wrapper.emitted('delete-session')).toBeFalsy()
    await wrapper.vm.$nextTick()
    expect(document.body.textContent).toContain('Delete this chat?')
    expect(document.body.textContent).toContain('This cannot be undone.')
    const confirm = Array.from(document.querySelectorAll('[role="dialog"] button')).find(
      (b) => b.textContent?.trim() === 'Delete',
    )
    confirm?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('open-session')).toBeFalsy()
    expect(wrapper.emitted('delete-session')?.[0]).toEqual(['s1'])
  })

  it('rename control does not open the session', async () => {
    const wrapper = mountSidebar({
      currentSessionId: null,
      sessions: [
        {
          id: 's1',
          title: 'Write a launch tweet',
          createdAt: Date.now(),
          updatedAt: Date.now(),
          messages: [],
        },
      ],
    })
    const rename = wrapper.get('[aria-label="Rename Write a launch tweet"]')
    await rename.trigger('click')
    expect(wrapper.emitted('open-session')).toBeFalsy()
    expect(wrapper.emitted('rename-session')).toBeFalsy()
    await wrapper.vm.$nextTick()
    const input = wrapper.find('input')
    expect(input.exists()).toBe(true)
    await input.setValue('Launch copy')
    await input.trigger('keydown', { key: 'Enter' })
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('open-session')).toBeFalsy()
    expect(wrapper.emitted('rename-session')?.[0]).toEqual(['s1', 'Launch copy'])
  })

  it('cancels inline rename on Escape and ignores empty blur', async () => {
    const wrapper = mountSidebar({
      currentSessionId: null,
      sessions: [
        {
          id: 's1',
          title: 'Write a launch tweet',
          createdAt: Date.now(),
          updatedAt: Date.now(),
          messages: [],
        },
      ],
    })
    await wrapper.get('[aria-label="Rename Write a launch tweet"]').trigger('click')
    const input = wrapper.find('input')
    await input.setValue('   ')
    await input.trigger('keydown', { key: 'Escape' })
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('rename-session')).toBeFalsy()
    expect(wrapper.emitted('open-session')).toBeFalsy()
    expect(wrapper.find('input').exists()).toBe(false)

    await wrapper.get('[aria-label="Rename Write a launch tweet"]').trigger('click')
    const input2 = wrapper.find('input')
    await input2.setValue('   ')
    await input2.trigger('blur')
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('rename-session')).toBeFalsy()
    expect(wrapper.emitted('open-session')).toBeFalsy()
  })

  it('double-clicking a chat title starts rename without emitting open from the rename control', async () => {
    const wrapper = mountSidebar({
      currentSessionId: null,
      sessions: [
        {
          id: 's1',
          title: 'Write a launch tweet',
          createdAt: Date.now(),
          updatedAt: Date.now(),
          messages: [],
        },
      ],
    })
    const item = wrapper.findAll('button').find((b) => b.text().includes('Write a launch tweet'))
    await item?.trigger('dblclick')
    await wrapper.vm.$nextTick()
    expect(wrapper.find('input').exists()).toBe(true)
    expect(wrapper.emitted('rename-session')).toBeFalsy()
  })

  it('lists recent chats and restores one on select', async () => {
    const wrapper = mountSidebar({
      currentSessionId: null,
      sessions: [
        {
          id: 's1',
          title: 'Write a launch tweet',
          createdAt: Date.now(),
          updatedAt: Date.now(),
          messages: [],
        },
      ],
    })
    expect(wrapper.text()).toContain('Recent chats')
    expect(wrapper.text()).toContain('Write a launch tweet')
    const item = wrapper.findAll('button').find((b) => b.text().includes('Write a launch tweet'))
    await item?.trigger('click')
    expect(wrapper.emitted('open-session')?.[0]).toEqual(['s1'])
  })

  it('closes the mobile drawer on Escape', async () => {
    const wrapper = mountSidebar({ open: false })
    await wrapper.setProps({ open: true })
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('update:open')?.[0]).toEqual([false])
  })
})
