import { describe, expect, it } from 'vitest'
import {
  readSessionIdFromLocation,
  writeSessionIdToLocation,
  readModeFromLocation,
  writeModeToLocation,
  sessionSharePath,
  readSettingsFromLocation,
  writeSettingsToLocation,
} from './sessionUrl'
import { PROVIDER_PRESETS } from '../data/templates'

const PRESET_IDS = PROVIDER_PRESETS.map((p) => p.id)

function setSearch(search: string) {
  const path = window.location.pathname || '/'
  const next = search ? path + (search.startsWith('?') ? search : '?' + search) : path
  window.history.replaceState(null, '', next)
}

describe('sessionUrl', () => {
  it('reads s, then session, and ignores blanks', () => {
    expect(readSessionIdFromLocation('')).toBeNull()
    expect(readSessionIdFromLocation('?')).toBeNull()
    expect(readSessionIdFromLocation('?s=')).toBeNull()
    expect(readSessionIdFromLocation('?s=%20')).toBeNull()
    expect(readSessionIdFromLocation('?s=abc')).toBe('abc')
    expect(readSessionIdFromLocation('?session=xyz')).toBe('xyz')
    expect(readSessionIdFromLocation('?s=from-s&session=from-session')).toBe(
      'from-s',
    )
    expect(readSessionIdFromLocation('?other=1')).toBeNull()
  })

  it('writes ?s= with replaceState and strips both aliases on new chat', () => {
    setSearch('?session=old&keep=1')
    writeSessionIdToLocation('s1')
    const withId = new URLSearchParams(window.location.search)
    expect(withId.get('s')).toBe('s1')
    expect(withId.get('session')).toBeNull()
    expect(withId.get('keep')).toBe('1')

    writeSessionIdToLocation(null)
    const bare = new URLSearchParams(window.location.search)
    expect(bare.get('s')).toBeNull()
    expect(bare.get('session')).toBeNull()
    expect(bare.get('keep')).toBe('1')
  })

  it('builds a path-only share link and skips empty ids', () => {
    expect(sessionSharePath(null)).toBeNull()
    expect(sessionSharePath(undefined)).toBeNull()
    expect(sessionSharePath('')).toBeNull()
    expect(sessionSharePath('   ')).toBeNull()
    expect(sessionSharePath('abc', '/')).toBe('/?s=abc')
    expect(sessionSharePath('abc', '/app/')).toBe('/app/?s=abc')
    expect(sessionSharePath('a b', '/')).toBe('/?s=a%20b')
  })

  it('reads mode, ignoring blanks', () => {
    expect(readModeFromLocation('')).toBeNull()
    expect(readModeFromLocation('?')).toBeNull()
    expect(readModeFromLocation('?mode=')).toBeNull()
    expect(readModeFromLocation('?mode=%20')).toBeNull()
    expect(readModeFromLocation('?mode=blog')).toBe('blog')
    expect(readModeFromLocation('?s=abc&mode=linkedin')).toBe('linkedin')
    expect(readModeFromLocation('?s=abc')).toBeNull()
  })

  it('writes ?mode= and omits default chat without wiping s', () => {
    setSearch('?s=abc&keep=1')
    writeModeToLocation('blog')
    const withMode = new URLSearchParams(window.location.search)
    expect(withMode.get('s')).toBe('abc')
    expect(withMode.get('mode')).toBe('blog')
    expect(withMode.get('keep')).toBe('1')

    writeModeToLocation('chat')
    const chat = new URLSearchParams(window.location.search)
    expect(chat.get('s')).toBe('abc')
    expect(chat.get('mode')).toBeNull()
    expect(chat.get('keep')).toBe('1')

    writeModeToLocation('linkedin')
    writeModeToLocation(null)
    const stripped = new URLSearchParams(window.location.search)
    expect(stripped.get('s')).toBe('abc')
    expect(stripped.get('mode')).toBeNull()
  })

  it('includes non-chat mode on share links and omits chat', () => {
    expect(sessionSharePath('abc', '/', 'chat')).toBe('/?s=abc')
    expect(sessionSharePath('abc', '/', 'blog')).toBe('/?s=abc&mode=blog')
    expect(sessionSharePath(null, '/', 'blog')).toBe('/?mode=blog')
    expect(sessionSharePath('', '/', 'linkedin')).toBe('/?mode=linkedin')
    expect(sessionSharePath(null, '/', 'chat')).toBeNull()
    expect(sessionSharePath(null, '/app/', 'email')).toBe('/app/?mode=email')
  })
  it('reads settings=1 / true as open with no focus', () => {
    expect(readSettingsFromLocation('')).toEqual({ open: false })
    expect(readSettingsFromLocation('?')).toEqual({ open: false })
    expect(readSettingsFromLocation('?settings=')).toEqual({ open: false })
    expect(readSettingsFromLocation('?settings=%20')).toEqual({ open: false })
    expect(readSettingsFromLocation('?settings=1', PRESET_IDS)).toEqual({
      open: true,
    })
    expect(readSettingsFromLocation('?settings=true', PRESET_IDS)).toEqual({
      open: true,
    })
    expect(readSettingsFromLocation('?settings=TRUE', PRESET_IDS)).toEqual({
      open: true,
    })
  })

  it('reads settings=<preset> as open with that focus', () => {
    expect(readSettingsFromLocation('?settings=groq', PRESET_IDS)).toEqual({
      open: true,
      focusProviderId: 'groq',
    })
    expect(readSettingsFromLocation('?s=abc&settings=groq', PRESET_IDS)).toEqual(
      {
        open: true,
        focusProviderId: 'groq',
      },
    )
    expect(
      readSettingsFromLocation('?settings=openrouter', PRESET_IDS),
    ).toEqual({ open: true, focusProviderId: 'openrouter' })
    expect(
      readSettingsFromLocation('?settings=custom', PRESET_IDS),
    ).toEqual({ open: true, focusProviderId: 'custom' })
    expect(readSettingsFromLocation('?settings=GROQ', PRESET_IDS)).toEqual({
      open: true,
      focusProviderId: 'groq',
    })
  })

  it('opens without focus for unknown id-like values and ignores junk', () => {
    expect(
      readSettingsFromLocation('?settings=not-a-preset', PRESET_IDS),
    ).toEqual({ open: true })
    expect(readSettingsFromLocation('?settings=nope', PRESET_IDS)).toEqual({
      open: true,
    })
    expect(readSettingsFromLocation('?settings=!!!', PRESET_IDS)).toEqual({
      open: false,
    })
    expect(
      readSettingsFromLocation('?settings=hello%20world', PRESET_IDS),
    ).toEqual({ open: false })
    expect(readSettingsFromLocation('?settings=%3Cscript%3E', PRESET_IDS)).toEqual(
      { open: false },
    )
  })

  it('writes settings without wiping s or mode, and strips on close', () => {
    setSearch('?s=abc&mode=blog&keep=1')
    writeSettingsToLocation(true)
    const openPlain = new URLSearchParams(window.location.search)
    expect(openPlain.get('settings')).toBe('1')
    expect(openPlain.get('s')).toBe('abc')
    expect(openPlain.get('mode')).toBe('blog')
    expect(openPlain.get('keep')).toBe('1')

    writeSettingsToLocation(true, 'groq')
    const focused = new URLSearchParams(window.location.search)
    expect(focused.get('settings')).toBe('groq')
    expect(focused.get('s')).toBe('abc')
    expect(focused.get('mode')).toBe('blog')

    writeSettingsToLocation(false)
    const closed = new URLSearchParams(window.location.search)
    expect(closed.get('settings')).toBeNull()
    expect(closed.get('s')).toBe('abc')
    expect(closed.get('mode')).toBe('blog')
    expect(closed.get('keep')).toBe('1')
  })

  it('omits settings from share links even when mode and session are set', () => {
    expect(sessionSharePath('abc', '/', 'blog')).toBe('/?s=abc&mode=blog')
    expect(sessionSharePath('abc', '/', 'blog')).not.toContain('settings')
    expect(sessionSharePath(null, '/', 'blog')).toBe('/?mode=blog')
    expect(sessionSharePath('abc', '/', 'chat')).toBe('/?s=abc')
  })
})
