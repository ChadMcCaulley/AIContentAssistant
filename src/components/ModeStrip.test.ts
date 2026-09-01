import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { CONTENT_TEMPLATES } from '../data/templates'
import ModeStrip from './ModeStrip.vue'

describe('ModeStrip', () => {
  it('marks the active mode and emits updates', async () => {
    const wrapper = mount(ModeStrip, {
      props: { mode: 'chat', templates: CONTENT_TEMPLATES },
    })
    const tabs = wrapper.findAll('[role="tab"]')
    expect(tabs[0].attributes('aria-selected')).toBe('true')
    const blog = tabs.find((t) => t.text().includes('Blog Post'))
    await blog?.trigger('click')
    expect(wrapper.emitted('update:mode')?.[0]).toEqual(['blog'])
  })
})
