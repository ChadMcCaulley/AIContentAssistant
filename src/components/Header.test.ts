import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { browserProvider, groqProvider } from '../test/fixtures'
import Header from './Header.vue'

describe('Header', () => {
  it('shows the current mode and emits theme, menu, and settings events', async () => {
    const wrapper = mount(Header, {
      props: {
        modeLabel: 'Blog Post',
        isDark: true,
        connectionLabel: 'Browser · ready',
        isConfigured: true,
        providers: [browserProvider, groqProvider],
        currentProviderId: 'browser',
      },
    })
    expect(wrapper.text()).toContain('AI Content Assistant')
    expect(wrapper.text()).toContain('Blog Post')

    await wrapper.get('[aria-label="Open menu"]').trigger('click')
    expect(wrapper.emitted('open-menu')).toBeTruthy()

    await wrapper.get('[aria-label="Switch to light mode"]').trigger('click')
    expect(wrapper.emitted('toggle-theme')).toBeTruthy()

    const settings = wrapper.findAll('button').find((b) => b.text() === 'Settings')
    await settings?.trigger('click')
    expect(wrapper.emitted('open-settings')).toBeTruthy()

    const neu = wrapper.findAll('button').find((b) => b.text() === 'New chat')
    await neu?.trigger('click')
    expect(wrapper.emitted('new-chat')).toBeTruthy()
  })

  it('uses a moon icon affordance in light mode', () => {
    const wrapper = mount(Header, {
      props: {
        isDark: false,
        isConfigured: false,
        providers: [browserProvider],
        currentProviderId: 'browser',
      },
    })
    expect(wrapper.get('[aria-label="Switch to dark mode"]').exists()).toBe(true)
  })
})
