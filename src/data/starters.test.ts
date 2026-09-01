import { describe, expect, it } from 'vitest'
import { MODE_STARTERS } from './starters'
import { CONTENT_TEMPLATES } from './templates'

describe('MODE_STARTERS', () => {
  it('provides at least one starter prompt for every content mode', () => {
    for (const t of CONTENT_TEMPLATES) {
      const starters = MODE_STARTERS[t.id]
      expect(starters?.length).toBeGreaterThan(0)
      for (const s of starters) {
        expect(s.label).toBeTruthy()
        expect(s.prompt.trim().length).toBeGreaterThan(8)
      }
    }
  })
})
