import type { Message } from '../types'
import { copyToClipboard } from './clipboard'

export function messagesToMarkdown(
  messages: Message[],
  options?: { title?: string; modeLabel?: string },
): string {
  const title = options?.title ?? 'AI Content Assistant'
  const mode = options?.modeLabel ? ` \u00B7 ${options.modeLabel}` : ''
  const date = new Date().toISOString().slice(0, 10)

  const lines = [
    `# ${title}${mode}`,
    ``,
    `_Exported ${date}_`,
    ``,
  ]

  for (const m of messages) {
    if (!m.content?.trim() || m.isStreaming) continue
    const who = m.role === 'user' ? 'You' : m.role === 'assistant' ? 'Assistant' : 'System'
    lines.push(`## ${who}`, ``, m.content.trim(), ``)
  }

  return lines.join('\n').trim() + '\n'
}

export function downloadTextFile(filename: string, content: string, mime = 'text/markdown;charset=utf-8') {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function exportConversationMarkdown(
  messages: Message[],
  options?: { title?: string; modeLabel?: string },
): string {
  const md = messagesToMarkdown(messages, options)
  const stamp = new Date().toISOString().slice(0, 10)
  const safeMode = (options?.modeLabel || 'chat')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  downloadTextFile(`ai-content-${safeMode || 'chat'}-${stamp}.md`, md)
  return md
}

/** Open X/Twitter compose with text (truncated for intent URL limits). */
export function shareOnX(text: string): void {
  const max = 260
  let body = text.trim()
  if (body.length > max) body = body.slice(0, max - 1) + '...'
  const url = new URL('https://twitter.com/intent/tweet')
  url.searchParams.set('text', body)
  window.open(url.toString(), '_blank', 'noopener,noreferrer')
}

/**
 * LinkedIn does not support prefilled body text reliably.
 * Copy full content, then open LinkedIn feed so the user can paste.
 */
export async function shareOnLinkedIn(text: string): Promise<boolean> {
  const ok = await copyToClipboard(text)
  window.open('https://www.linkedin.com/feed/', '_blank', 'noopener,noreferrer')
  return ok
}

export async function shareOutput(content: string, channel: 'x' | 'linkedin' | 'copy') {
  const text = content.trim()
  if (!text) return { ok: false, message: 'Nothing to share' }

  if (channel === 'copy') {
    const ok = await copyToClipboard(text)
    return { ok, message: ok ? 'Copied for sharing' : 'Could not copy' }
  }
  if (channel === 'x') {
    shareOnX(text)
    return { ok: true, message: 'Opened X compose' }
  }
  const ok = await shareOnLinkedIn(text)
  return {
    ok,
    message: ok
      ? 'Copied -- paste into LinkedIn'
      : 'Opened LinkedIn (copy failed)',
  }
}
