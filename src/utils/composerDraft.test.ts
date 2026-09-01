import { describe, expect, it } from 'vitest'
import {
  composerDraftKey,
  readComposerDraft,
  writeComposerDraft,
} from './composerDraft'

describe('composerDraft', () => {
  it('keys new chat as aca:draft:new and sessions by id', () => {
    expect(composerDraftKey(null)).toBe('aca:draft:new')
    expect(composerDraftKey(undefined)).toBe('aca:draft:new')
    expect(composerDraftKey('s1')).toBe('aca:draft:s1')
  })

  it('writes text and clears empty drafts', () => {
    writeComposerDraft(null, 'half typed')
    expect(readComposerDraft(null)).toBe('half typed')
    expect(localStorage.getItem('aca:draft:new')).toBe('half typed')

    writeComposerDraft('s1', 'other session')
    expect(readComposerDraft('s1')).toBe('other session')
    expect(readComposerDraft(null)).toBe('half typed')

    writeComposerDraft(null, '')
    expect(readComposerDraft(null)).toBe('')
    expect(localStorage.getItem('aca:draft:new')).toBeNull()
    expect(readComposerDraft('s1')).toBe('other session')
  })
})
