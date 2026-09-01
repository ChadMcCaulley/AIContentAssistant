import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { makeMessage } from '../test/fixtures'
import ChatMessage from './ChatMessage.vue'

vi.mock('../utils/export', async () => {
  const actual = await vi.importActual<typeof import('../utils/export')>('../utils/export')
  return {
    ...actual,
    shareOutput: vi.fn(async (_content: string, channel: string) => {
      if (channel === 'copy') return { ok: true, message: 'Copied for sharing' }
      if (channel === 'x') return { ok: true, message: 'Opened X compose' }
      return { ok: true, message: 'Copied -- paste into LinkedIn' }
    }),
  }
})

import { shareOutput } from '../utils/export'

describe('ChatMessage', () => {
  it('renders user text without interpreting HTML', () => {
    const wrapper = mount(ChatMessage, {
      props: {
        message: makeMessage({
          role: 'user',
          content: '<b>plain</b>',
          attachments: [
            {
              id: 'f1',
              name: 'brief.txt',
              mime: 'text/plain',
              size: 4,
              kind: 'text',
              data: 'hi',
            },
          ],
        }),
      },
    })
    expect(wrapper.text()).toContain('<b>plain</b>')
    expect(wrapper.text()).toContain('File: brief.txt')
    expect(wrapper.find('.prose').exists()).toBe(false)
  })

  it('renders sanitized assistant markdown and strips script/onerror', () => {
    const wrapper = mount(ChatMessage, {
      props: {
        message: makeMessage({
          role: 'assistant',
          content:
            '# Hello\n\n<script>alert(1)</script><img src="x" onerror="alert(1)"><a href="https://example.com">link</a>',
        }),
      },
    })
    const html = wrapper.get('.prose').element.innerHTML
    expect(html).toContain('<h1')
    expect(html).toContain('Hello')
    expect(html).not.toMatch(/<script/i)
    expect(html).not.toMatch(/onerror/i)
    expect(html).toContain('link')
  })

  it('shows a thinking state while streaming with no content yet', () => {
    const wrapper = mount(ChatMessage, {
      props: {
        message: makeMessage({
          role: 'assistant',
          content: '',
          isStreaming: true,
          status: 'streaming',
        }),
        streamHint: 'Downloading the on-device model...',
        streamProgress: 0.4,
      },
    })
    expect(wrapper.text()).toContain('Downloading the on-device model...')
    expect(wrapper.text()).toContain('40%')
    expect(wrapper.find('[aria-busy="true"]').exists()).toBe(true)
  })

  it('shows failed empty-state copy and Settings / Retry actions', async () => {
    const wrapper = mount(ChatMessage, {
      props: {
        isLast: true,
        message: makeMessage({
          role: 'assistant',
          content: '',
          status: 'error',
          errorMessage: 'Invalid API key',
        }),
      },
    })
    expect(wrapper.text()).toContain('Reply failed')
    expect(wrapper.text()).toContain('Invalid API key')
    await wrapper.get('button').trigger('click')
    // first visible action on failed empty is Retry (isLast)
    expect(wrapper.emitted('regenerate') || wrapper.emitted('open-settings')).toBeTruthy()
    const settings = wrapper.findAll('button').find((b) => b.text() === 'Settings')
    await settings?.trigger('click')
    expect(wrapper.emitted('open-settings')).toBeTruthy()
  })

  it('keeps cancelled partial replies and labels the action Retry', () => {
    const wrapper = mount(ChatMessage, {
      props: {
        isLast: true,
        message: makeMessage({
          role: 'assistant',
          content: 'half',
          status: 'cancelled',
          errorMessage: 'Stopped. Partial reply kept.',
        }),
      },
    })
    expect(wrapper.text()).toContain('half')
    expect(wrapper.text()).toContain('Stopped. Partial reply kept.')
    expect(wrapper.text()).toContain('Retry')
  })

  it('lets the user retry when the last message is an unanswered user turn', async () => {
    const wrapper = mount(ChatMessage, {
      props: {
        isLast: true,
        message: makeMessage({ role: 'user', content: 'Still waiting' }),
      },
    })
    const retry = wrapper.findAll('button').find((b) => b.text() === 'Retry')
    expect(retry).toBeTruthy()
    await retry?.trigger('click')
    expect(wrapper.emitted('regenerate')).toBeTruthy()
  })

  it('emits copy and share toasts from the action row', async () => {
    const wrapper = mount(ChatMessage, {
      attachTo: document.body,
      props: {
        isLast: true,
        message: makeMessage({
          role: 'assistant',
          content: 'Ship it',
          status: 'complete',
        }),
      },
    })
    const buttons = wrapper.findAll('button')
    const copy = buttons.find((b) => b.text() === 'Copy')
    await copy?.trigger('click')
    expect(wrapper.emitted('copy')).toBeTruthy()
    expect(copy?.text()).toBe('Copied')

    await buttons.find((b) => b.text() === 'Share')?.trigger('click')
    await wrapper.get('[role="menuitem"]').trigger('click')
    expect(shareOutput).toHaveBeenCalledWith('Ship it', 'copy')
    expect(wrapper.emitted('toast')?.[0]).toEqual(['Copied for sharing'])
  })
})
