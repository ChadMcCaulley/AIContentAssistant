import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import ChatInput from './ChatInput.vue'

function mountInput(props: Record<string, unknown> = {}) {
  return mount(ChatInput, {
    props: {
      isStreaming: false,
      placeholder: 'Message the AI...',
      ...props,
    },
    attachTo: document.body,
  })
}

describe('ChatInput', () => {
  it('does not send empty messages', async () => {
    const wrapper = mountInput()
    await wrapper.get('[aria-label="Send message"]').trigger('click')
    expect(wrapper.emitted('send')).toBeUndefined()
  })

  it('sends trimmed text on click and Enter, but not Shift+Enter', async () => {
    const wrapper = mountInput()
    const textarea = wrapper.get('textarea')
    await textarea.setValue('  Hello world  ')
    await wrapper.get('[aria-label="Send message"]').trigger('click')
    expect(wrapper.emitted('send')?.[0]).toEqual(['Hello world', []])
    expect((textarea.element as HTMLTextAreaElement).value).toBe('')

    await textarea.setValue('Again')
    await textarea.trigger('keydown', { key: 'Enter', shiftKey: true })
    expect(wrapper.emitted('send')).toHaveLength(1)

    await textarea.trigger('keydown', { key: 'Enter', shiftKey: false })
    expect(wrapper.emitted('send')?.[1]).toEqual(['Again', []])
  })

  it('blocks send when setup is required and opens settings', async () => {
    const wrapper = mountInput({ requiresSetup: true })
    expect(wrapper.text()).toMatch(/Connect an AI path/)
    await wrapper.get('textarea').setValue('Hi')
    await wrapper.get('[aria-label="Add API key to send"]').trigger('click')
    expect(wrapper.emitted('send')).toBeUndefined()
    expect(wrapper.emitted('open-settings')).toBeTruthy()
    expect(wrapper.emitted('toast')?.[0]).toEqual([
      'Connect Browser AI or add a free key in Settings',
    ])
  })

  it('shows Stop while streaming and emits stop', async () => {
    const wrapper = mountInput({
      isStreaming: true,
      statusHint: 'Generating. Stop keeps any partial text so you can retry.',
    })
    expect(wrapper.text()).toContain('Stop')
    expect(wrapper.text()).toContain('Generating')
    await wrapper.get('[aria-label="Stop generating"]').trigger('click')
    expect(wrapper.emitted('stop')).toBeTruthy()
  })

  it('applies a draft from the parent', async () => {
    const wrapper = mountInput({ draft: '' })
    await wrapper.setProps({ draft: 'Use this starter' })
    await nextTick()
    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe(
      'Use this starter',
    )
    expect(wrapper.emitted('update:draft')?.at(-1)).toEqual(['Use this starter'])
  })

  it('emits update:draft while typing and clears it on send', async () => {
    const wrapper = mountInput()
    const textarea = wrapper.get('textarea')
    await textarea.setValue('half typed')
    expect(wrapper.emitted('update:draft')?.at(-1)).toEqual(['half typed'])
    await wrapper.get('[aria-label="Send message"]').trigger('click')
    expect(wrapper.emitted('send')?.[0]).toEqual(['half typed', []])
    expect(wrapper.emitted('update:draft')?.at(-1)).toEqual([''])
    expect((textarea.element as HTMLTextAreaElement).value).toBe('')
  })

  it('applies an empty draft when the parent switches sessions', async () => {
    const wrapper = mountInput({ draft: 'keep me' })
    await nextTick()
    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe(
      'keep me',
    )
    await wrapper.setProps({ draft: '' })
    await nextTick()
    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe(
      '',
    )
  })

  it('attaches a dropped text file and can remove it', async () => {
    const wrapper = mountInput()
    const file = new File(['hello'], 'notes.txt', { type: 'text/plain' })
    const dt = {
      files: [file],
    }
    await wrapper.get('.rounded-2xl').trigger('drop', { dataTransfer: dt })
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain('notes.txt')
    })
    expect(wrapper.emitted('toast')?.some((c) => String(c[0]).includes('Attached'))).toBe(
      true,
    )

    await wrapper.get('[aria-label="Remove attachment"]').trigger('click')
    expect(wrapper.text()).not.toContain('notes.txt')
  })

  it('Open setup from the callout emits open-settings', async () => {
    const wrapper = mountInput({ requiresSetup: true })
    await wrapper.get('button.btn-primary').trigger('click')
    expect(wrapper.emitted('open-settings')).toBeTruthy()
  })
})
