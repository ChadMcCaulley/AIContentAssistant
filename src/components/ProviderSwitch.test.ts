import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { browserProvider, groqProvider } from '../test/fixtures'
import ProviderSwitch from './ProviderSwitch.vue'

describe('ProviderSwitch', () => {
  it('shows a connect CTA when not configured', () => {
    const wrapper = mount(ProviderSwitch, {
      props: {
        providers: [browserProvider, groqProvider],
        currentId: 'groq',
        isConfigured: false,
      },
    })
    expect(wrapper.text()).toContain('Connect AI')
  })

  it('selects Browser AI directly and opens settings for cloud providers', async () => {
    const wrapper = mount(ProviderSwitch, {
      attachTo: document.body,
      props: {
        providers: [browserProvider, groqProvider],
        currentId: 'browser',
        connectionLabel: 'Browser · ready',
        isConfigured: true,
      },
    })
    await wrapper.get('[aria-haspopup="menu"]').trigger('click')
    expect(wrapper.get('[role="menu"]').text()).toContain('Switch provider')

    const items = wrapper.findAll('[role="menuitem"]')
    const browser = items.find((b) => b.text().includes('Browser AI'))
    await browser?.trigger('click')
    expect(wrapper.emitted('select')?.[0]).toEqual(['browser'])

    await wrapper.get('[aria-haspopup="menu"]').trigger('click')
    const groq = wrapper.findAll('[role="menuitem"]').find((b) => b.text().includes('Groq'))
    await groq?.trigger('click')
    expect(wrapper.emitted('open-settings')?.[0]).toEqual(['groq'])
  })

  it('closes on Escape and can open full settings', async () => {
    const wrapper = mount(ProviderSwitch, {
      attachTo: document.body,
      props: {
        providers: [browserProvider],
        currentId: 'browser',
        isConfigured: true,
        connectionLabel: 'Browser AI',
      },
    })
    await wrapper.get('[aria-haspopup="menu"]').trigger('click')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)

    await wrapper.get('[aria-haspopup="menu"]').trigger('click')
    const full = wrapper.findAll('[role="menuitem"]').find((b) =>
      b.text().includes('Open full Settings'),
    )
    await full?.trigger('click')
    expect(wrapper.emitted('open-settings')).toBeTruthy()
  })
})
