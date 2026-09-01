import { describe, expect, it } from 'vitest'
import {
  ACCEPT_ATTACHMENTS,
  buildUserPayload,
  fileToAttachment,
  filesToAttachments,
} from './attachments'
import type { Attachment } from '../types'

function textFile(name: string, contents: string, type = 'text/plain') {
  return new File([contents], name, { type })
}

function sizedFile(name: string, type: string, size: number) {
  const file = new File(['x'], name, { type })
  Object.defineProperty(file, 'size', { value: size })
  return file
}

const imageAtt = (name: string, data = 'data:image/png;base64,abc'): Attachment => ({
  id: `img-${name}`,
  name,
  mime: 'image/png',
  size: 12,
  kind: 'image',
  data,
  previewUrl: data,
})

const textAtt = (name: string, data: string): Attachment => ({
  id: `txt-${name}`,
  name,
  mime: 'text/plain',
  size: data.length,
  kind: 'text',
  data,
})

describe('fileToAttachment', () => {
  it('reads images as data URLs', async () => {
    const file = new File([new Uint8Array([1, 2, 3])], 'shot.png', { type: 'image/png' })
    const att = await fileToAttachment(file)
    expect(att.kind).toBe('image')
    expect(att.name).toBe('shot.png')
    expect(att.data.startsWith('data:')).toBe(true)
    expect(att.previewUrl).toBe(att.data)
    expect(att.id).toBeTruthy()
  })

  it('rejects oversized images and text files', async () => {
    await expect(
      fileToAttachment(sizedFile('huge.png', 'image/png', 4 * 1024 * 1024 + 1)),
    ).rejects.toThrow(/too large \(max 4 MB\)/)

    await expect(
      fileToAttachment(sizedFile('huge.txt', 'text/plain', 200 * 1024 + 1)),
    ).rejects.toThrow(/too large \(max 200 KB/)
  })

  it('treats known extensions as text even without a text mime', async () => {
    const att = await fileToAttachment(new File(['export const x = 1'], 'app.ts', { type: '' }))
    expect(att.kind).toBe('text')
    expect(att.data).toContain('export const x = 1')
  })

  it('truncates very long text files', async () => {
    const att = await fileToAttachment(textFile('novel.txt', 'z'.repeat(40_001)))
    expect(att.data.startsWith('z'.repeat(40_000))).toBe(true)
    expect(att.data).toContain('truncated')
  })

  it('rejects unsupported binaries', async () => {
    await expect(
      fileToAttachment(new File(['pdf'], 'deck.pdf', { type: 'application/pdf' })),
    ).rejects.toThrow(/not a supported type/)
  })
})

describe('filesToAttachments', () => {
  it('collects successes and per-file errors, and enforces the 4-file cap', async () => {
    const files = [
      textFile('a.txt', 'a'),
      textFile('b.txt', 'b'),
      textFile('c.txt', 'c'),
      new File(['x'], 'nope.pdf', { type: 'application/pdf' }),
      textFile('e.txt', 'e'),
    ]
    const { attachments, errors } = await filesToAttachments(files, 0)
    expect(errors.some((e) => e.includes('up to 4 files'))).toBe(true)
    expect(errors.some((e) => e.includes('not a supported type'))).toBe(true)
    expect(attachments.map((a) => a.name)).toEqual(['a.txt', 'b.txt', 'c.txt'])
  })

  it('adds nothing when the existing count is already at the cap', async () => {
    const { attachments, errors } = await filesToAttachments([textFile('a.txt', 'a')], 4)
    expect(attachments).toEqual([])
    expect(errors[0]).toMatch(/up to 4 files/)
  })
})

describe('buildUserPayload', () => {
  it('returns plain text when there are no images', () => {
    const { displayContent, apiContent } = buildUserPayload('Please review', [
      textAtt('notes.md', '# outline'),
    ])
    expect(displayContent).toContain('Please review')
    expect(displayContent).toContain('📎 notes.md')
    expect(apiContent).toBe('Please review\n\n--- File: notes.md ---\n# outline')
  })

  it('adds a default analyze prompt for image-only messages', () => {
    const { displayContent, apiContent } = buildUserPayload('  ', [imageAtt('hero.png')])
    expect(displayContent).toContain('🖼️ hero.png')
    expect(Array.isArray(apiContent)).toBe(true)
    const parts = apiContent as { type: string; text?: string; image_url?: { url: string } }[]
    expect(parts[0]).toEqual({
      type: 'text',
      text: 'Please analyze the attached image(s).',
    })
    expect(parts[1]).toEqual({
      type: 'image_url',
      image_url: { url: 'data:image/png;base64,abc' },
    })
  })

  it('builds multimodal parts when text and images are combined', () => {
    const { apiContent, displayContent } = buildUserPayload('Caption this', [
      imageAtt('a.png'),
      textAtt('ctx.txt', 'context'),
    ])
    expect(displayContent).toContain('Caption this')
    expect(displayContent).toContain('📎 ctx.txt')
    expect(displayContent).toContain('🖼️ a.png')
    const parts = apiContent as { type: string; text?: string }[]
    expect(parts[0].type).toBe('text')
    expect(parts[0].text).toContain('Caption this')
    expect(parts[0].text).toContain('--- File: ctx.txt ---')
  })
})

describe('ACCEPT_ATTACHMENTS', () => {
  it('includes images and common text extensions', () => {
    expect(ACCEPT_ATTACHMENTS).toContain('image/*')
    expect(ACCEPT_ATTACHMENTS).toContain('.md')
    expect(ACCEPT_ATTACHMENTS).toContain('.json')
  })
})
