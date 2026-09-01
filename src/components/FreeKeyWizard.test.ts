import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import FreeKeyWizard from './FreeKeyWizard.vue'

describe('FreeKeyWizard', () => {
  it('does not apply short keys and applies a trimmed valid key', async () => {
    const wrapper = mount(FreeKeyWizard)
    const input = wrapper.get('input')
    await input.setValue('short')
    const apply = wrapper.findAll('button').find((b) => b.text().includes('Use this key'))
    expect(apply?.attributes('disabled')).toBeDefined()
    await apply?.trigger('click')
    expect(wrapper.emitted('apply')).toBeUndefined()

    await input.setValue('  gsk_longenough  ')
    await apply?.trigger('click')
    expect(wrapper.emitted('apply')?.[0]).toEqual(['gsk_longenough'])
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['gsk_longenough'])
  })

  it('opens the Groq console and offers Browser AI as an alternative', async () => {
    const open = vi.fn()
    vi.stubGlobal('open', open)
    const wrapper = mount(FreeKeyWizard)
    await wrapper.get('button.btn-primary').trigger('click')
    expect(open).toHaveBeenCalledWith(
      'https://console.groq.com/keys',
      '_blank',
      'noopener,noreferrer',
    )
    expect(wrapper.text()).toContain('Open keys page again')

    const browser = wrapper.findAll('button').find((b) =>
      b.text().toLowerCase().includes('browser'),
    )
    await browser?.trigger('click')
    expect(wrapper.emitted('use-browser')).toBeTruthy()
  })
})
