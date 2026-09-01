import { describe, expect, it } from 'vitest'
import { SAMPLE_GALLERY, samplesForMode } from './samples'
import { CONTENT_TEMPLATES } from './templates'
import type { ContentMode } from '../types'

describe('samplesForMode', () => {
  it('returns matching cards for studio modes', () => {
    expect(samplesForMode('linkedin').every((s) => s.mode === 'linkedin')).toBe(true)
    expect(samplesForMode('blog')[0].badge).toBe('Blog')
    expect(samplesForMode('email')[0].outputSnippet).toContain('Subject')
  })

  it('falls back to the first three gallery cards for chat and custom', () => {
    expect(samplesForMode('chat')).toEqual(SAMPLE_GALLERY.slice(0, 3))
    expect(samplesForMode('custom')).toEqual(SAMPLE_GALLERY.slice(0, 3))
  })

  it('every gallery card has a prompt, snippet, and a known mode', () => {
    const modes = new Set(CONTENT_TEMPLATES.map((t) => t.id))
    for (const card of SAMPLE_GALLERY) {
      expect(modes.has(card.mode as ContentMode)).toBe(true)
      expect(card.prompt.trim()).not.toBe('')
      expect(card.outputSnippet.trim().length).toBeGreaterThan(20)
    }
  })
})
