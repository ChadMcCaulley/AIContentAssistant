import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import SampleGallery from './SampleGallery.vue'

describe('SampleGallery', () => {
  it('shows a fallback gallery in chat mode and emits use-sample', async () => {
    const wrapper = mount(SampleGallery, { props: { mode: 'chat' } })
    expect(wrapper.text()).toContain('Sample outputs')
    expect(wrapper.text()).toContain('LinkedIn that gets comments')

    const preview = wrapper.findAll('button').find((b) => b.text().includes('Preview'))
    await preview?.trigger('click')
    expect(wrapper.text()).toContain('Use this prompt')
    await wrapper.get('button.bg-brand').trigger('click')
    const payload = wrapper.emitted('use-sample')?.[0]?.[0] as { prompt: string; mode: string }
    expect(payload.mode).toBe('linkedin')
    expect(payload.prompt).toMatch(/shipping an AI feature/i)
  })

  it('filters to the current studio mode', () => {
    const wrapper = mount(SampleGallery, { props: { mode: 'email' } })
    expect(wrapper.text()).toContain('Outreach that earns replies')
    expect(wrapper.text()).not.toContain('LinkedIn that gets comments')
  })

  it('uses an em dash in the offline-browse subtitle', () => {
    const wrapper = mount(SampleGallery, { props: { mode: 'chat' } })
    expect(wrapper.text()).toContain('\u2014 browse offline, then run live')
    expect(wrapper.text()).not.toContain('-- browse')
  })
})
