import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeMessage } from '../test/fixtures'
import {
  exportConversationMarkdown,
  messagesToMarkdown,
  shareOnX,
  shareOnLinkedIn,
  shareOutput,
} from './export'

describe('messagesToMarkdown', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-08-15T12:00:00.000Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders title, mode, date, and role headings', () => {
    const md = messagesToMarkdown(
      [
        makeMessage({ role: 'user', content: 'Write a hook' }),
        makeMessage({ id: 'a1', role: 'assistant', content: 'Start with tension.' }),
        makeMessage({ id: 's1', role: 'system', content: 'hidden system' }),
      ],
      { title: 'AI Content Assistant', modeLabel: 'Blog Post' },
    )

    expect(md).toContain('# AI Content Assistant \u00B7 Blog Post')
    expect(md).toContain('_Exported 2026-08-15_')
    expect(md).toContain('## You')
    expect(md).toContain('Write a hook')
    expect(md).toContain('## Assistant')
    expect(md).toContain('Start with tension.')
    expect(md).toContain('## System')
    expect(md.endsWith('\n')).toBe(true)
  })

  it('skips empty, whitespace-only, and still-streaming messages', () => {
    const md = messagesToMarkdown([
      makeMessage({ role: 'user', content: '   ' }),
      makeMessage({ id: 'a1', role: 'assistant', content: 'partial', isStreaming: true }),
      makeMessage({ id: 'u2', role: 'user', content: 'Keep this' }),
    ])

    expect(md).not.toContain('partial')
    expect(md).toContain('Keep this')
    expect(md).not.toMatch(/## You[\s\S]*## You/)
  })
})

describe('exportConversationMarkdown', () => {
  it('downloads a sanitized filename and returns the markdown', () => {
    const click = vi.fn()
    const created: HTMLAnchorElement[] = []
    const orig = document.createElement.bind(document)
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = orig(tag)
      if (tag === 'a') {
        el.click = click
        created.push(el as HTMLAnchorElement)
      }
      return el
    })
    const createUrl = vi.fn(() => 'blob:export')
    const revoke = vi.fn()
    vi.stubGlobal('URL', { createObjectURL: createUrl, revokeObjectURL: revoke })
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-08-15T12:00:00.000Z'))

    const md = exportConversationMarkdown(
      [makeMessage({ role: 'user', content: 'Hello' })],
      { modeLabel: 'X Thread' },
    )

    expect(md).toContain('Hello')
    expect(click).toHaveBeenCalled()
    expect(created[0]?.download).toBe('ai-content-x-thread-2026-08-15.md')
    expect(revoke).toHaveBeenCalledWith('blob:export')
  })
})

describe('share helpers', () => {
  beforeEach(() => {
    vi.stubGlobal('open', vi.fn())
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    })
  })

  it('opens X compose and truncates long bodies', () => {
    const long = 'x'.repeat(400)
    shareOnX(long)
    expect(window.open).toHaveBeenCalled()
    const url = String((window.open as ReturnType<typeof vi.fn>).mock.calls[0][0])
    expect(url).toContain('https://twitter.com/intent/tweet')
    const text = new URL(url).searchParams.get('text') || ''
    expect(text.endsWith('...')).toBe(true)
    // slice(0, 259) + '...' is 262 characters (intent URL budget, not 260 on the nose)
    expect(text.length).toBe(262)
  })

  it('copies then opens LinkedIn feed', async () => {
    const ok = await shareOnLinkedIn('draft post')
    expect(ok).toBe(true)
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('draft post')
    expect(window.open).toHaveBeenCalledWith(
      'https://www.linkedin.com/feed/',
      '_blank',
      'noopener,noreferrer',
    )
  })

  it('shareOutput handles empty, copy, x, and linkedin channels', async () => {
    expect(await shareOutput('   ', 'copy')).toEqual({
      ok: false,
      message: 'Nothing to share',
    })

    expect(await shareOutput('hello', 'copy')).toEqual({
      ok: true,
      message: 'Copied for sharing',
    })

    expect(await shareOutput('tweet me', 'x')).toEqual({
      ok: true,
      message: 'Opened X compose',
    })

    expect(await shareOutput('li post', 'linkedin')).toEqual({
      ok: true,
      message: 'Copied -- paste into LinkedIn',
    })
  })

  it('reports copy failure on the copy channel', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
    })
    Object.defineProperty(document, 'execCommand', {
      configurable: true,
      writable: true,
      value: vi.fn().mockReturnValue(false),
    })

    expect(await shareOutput('hello', 'copy')).toEqual({
      ok: false,
      message: 'Could not copy',
    })
  })
})
