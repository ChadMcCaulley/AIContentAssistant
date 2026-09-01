import type { Attachment } from '../types'

const MAX_FILES = 4
const MAX_IMAGE_BYTES = 4 * 1024 * 1024 // 4 MB
const MAX_TEXT_BYTES = 200 * 1024 // 200 KB
const MAX_TEXT_CHARS = 40_000

const TEXT_EXTS = new Set([
  'txt',
  'md',
  'markdown',
  'json',
  'csv',
  'tsv',
  'log',
  'xml',
  'html',
  'htm',
  'css',
  'js',
  'ts',
  'tsx',
  'jsx',
  'vue',
  'py',
  'rb',
  'go',
  'rs',
  'java',
  'c',
  'cpp',
  'h',
  'yml',
  'yaml',
  'toml',
  'ini',
  'env',
  'sh',
])

export const ACCEPT_ATTACHMENTS =
  'image/*,.txt,.md,.markdown,.json,.csv,.log,.xml,.html,.css,.js,.ts,.tsx,.jsx,.vue,.py,.yml,.yaml'

function extOf(name: string) {
  const i = name.lastIndexOf('.')
  return i >= 0 ? name.slice(i + 1).toLowerCase() : ''
}

function uid() {
  return crypto.randomUUID()
}

function readAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result || ''))
    r.onerror = () => reject(new Error('Failed to read file'))
    r.readAsDataURL(file)
  })
}

function readAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result || ''))
    r.onerror = () => reject(new Error('Failed to read file'))
    r.readAsText(file)
  })
}

export async function fileToAttachment(file: File): Promise<Attachment> {
  const mime = file.type || 'application/octet-stream'
  const isImage = mime.startsWith('image/')
  const ext = extOf(file.name)
  const isText =
    mime.startsWith('text/') ||
    mime === 'application/json' ||
    mime === 'application/xml' ||
    TEXT_EXTS.has(ext)

  if (isImage) {
    if (file.size > MAX_IMAGE_BYTES) {
      throw new Error(`Image "${file.name}" is too large (max 4 MB).`)
    }
    const data = await readAsDataURL(file)
    return {
      id: uid(),
      name: file.name,
      mime: mime || 'image/png',
      size: file.size,
      kind: 'image',
      data,
      previewUrl: data,
    }
  }

  if (isText) {
    if (file.size > MAX_TEXT_BYTES) {
      throw new Error(`File "${file.name}" is too large (max 200 KB for text).`)
    }
    let text = await readAsText(file)
    if (text.length > MAX_TEXT_CHARS) {
      text =
        text.slice(0, MAX_TEXT_CHARS) +
        `\n\n...[truncated -- file exceeded ${MAX_TEXT_CHARS} characters]`
    }
    return {
      id: uid(),
      name: file.name,
      mime: mime || 'text/plain',
      size: file.size,
      kind: 'text',
      data: text,
    }
  }

  throw new Error(
    `"${file.name}" is not a supported type. Use images or text files (.txt, .md, .json, code, etc.).`,
  )
}

export async function filesToAttachments(
  fileList: FileList | File[],
  existingCount = 0,
): Promise<{ attachments: Attachment[]; errors: string[] }> {
  const files = Array.from(fileList)
  const room = Math.max(0, MAX_FILES - existingCount)
  const errors: string[] = []
  if (files.length > room) {
    errors.push(`You can attach up to ${MAX_FILES} files per message.`)
  }
  const slice = files.slice(0, room)
  const attachments: Attachment[] = []
  for (const f of slice) {
    try {
      attachments.push(await fileToAttachment(f))
    } catch (e) {
      errors.push(e instanceof Error ? e.message : 'Failed to add file')
    }
  }
  return { attachments, errors }
}

/** Build user-visible caption + API content parts from text + attachments */
export function buildUserPayload(
  text: string,
  attachments: Attachment[],
): {
  displayContent: string
  apiContent: string | ApiContentPart[]
} {
  const images = attachments.filter((a) => a.kind === 'image')
  const texts = attachments.filter((a) => a.kind === 'text')

  const textBlocks: string[] = []
  if (text.trim()) textBlocks.push(text.trim())
  for (const t of texts) {
    textBlocks.push(`--- File: ${t.name} ---\n${t.data}`)
  }
  if (images.length && !text.trim() && !texts.length) {
    textBlocks.push('Please analyze the attached image(s).')
  }

  const displayParts: string[] = []
  if (text.trim()) displayParts.push(text.trim())
  for (const t of texts) {
    displayParts.push(`📎 ${t.name}`)
  }
  for (const img of images) {
    displayParts.push(`🖼️ ${img.name}`)
  }

  const body = textBlocks.join('\n\n')

  if (!images.length) {
    return { displayContent: displayParts.join('\n') || body, apiContent: body }
  }

  // Multimodal (OpenAI-compatible vision)
  const parts: ApiContentPart[] = [{ type: 'text', text: body || ' ' }]
  for (const img of images) {
    parts.push({
      type: 'image_url',
      image_url: { url: img.data },
    })
  }
  return {
    displayContent: displayParts.join('\n') || body,
    apiContent: parts,
  }
}

export type ApiContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } }
