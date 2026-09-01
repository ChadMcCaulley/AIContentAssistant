import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import Toast from './Toast.vue'

describe('Toast', () => {
  it('is hidden when message is null', () => {
    mount(Toast, { props: { message: null }, attachTo: document.body })
    expect(document.querySelector('[role="status"]')).toBeNull()
  })

  it('announces a live status message', () => {
    mount(Toast, {
      props: { message: 'Copied to clipboard' },
      attachTo: document.body,
    })
    const el = document.querySelector('[role="status"]')
    expect(el?.getAttribute('aria-live')).toBe('polite')
    expect(el?.textContent).toContain('Copied to clipboard')
  })
})
