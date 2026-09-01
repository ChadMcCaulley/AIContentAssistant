import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ConfirmDialog from './ConfirmDialog.vue'

function mountDialog(open = true) {
  return mount(ConfirmDialog, {
    attachTo: document.body,
    props: {
      open,
      title: 'Clear conversation?',
      message: 'This cannot be undone.',
      confirmLabel: 'Clear conversation',
      cancelLabel: 'Keep messages',
      danger: true,
    },
  })
}

describe('ConfirmDialog', () => {
  it('renders nothing when closed', () => {
    mountDialog(false)
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  it('emits confirm and closes', async () => {
    const wrapper = mountDialog(true)
    const dialog = document.querySelector('[role="dialog"]')
    expect(dialog?.textContent).toContain('Clear conversation?')
    const confirm = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Clear conversation'),
    )
    confirm?.click()
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('confirm')).toBeTruthy()
    expect(wrapper.emitted('update:open')?.[0]).toEqual([false])
  })

  it('closes on cancel, backdrop click, and Escape', async () => {
    const wrapper = mountDialog(true)
    const cancel = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Keep messages'),
    )
    cancel?.click()
    expect(wrapper.emitted('update:open')?.[0]).toEqual([false])

    await wrapper.setProps({ open: false })
    await wrapper.setProps({ open: true })
    const backdrop = document.querySelector('[role="dialog"] > div')
    backdrop?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('update:open')?.length).toBeGreaterThan(1)

    await wrapper.setProps({ open: false })
    await wrapper.setProps({ open: true })
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await wrapper.vm.$nextTick()
    expect(
      wrapper.emitted('update:open')?.every((c) => c[0] === false),
    ).toBe(true)
  })
})
