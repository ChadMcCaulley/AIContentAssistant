export type Role = 'system' | 'user' | 'assistant'

export interface Attachment {
  id: string
  name: string
  mime: string
  size: number
  kind: 'image' | 'text' | 'file'
  /** data URL for images; full text for text files */
  data: string
  previewUrl?: string
}

export type MessageStatus =
  | 'complete'
  | 'streaming'
  | 'cancelled'
  | 'error'
  | 'rate_limit'

export type LlmErrorKind =
  | 'rate_limit'
  | 'auth'
  | 'network'
  | 'not_found'
  | 'aborted'
  | 'webgpu'
  | 'generic'

export interface Message {
  id: string
  role: Role
  content: string
  timestamp: number
  isStreaming?: boolean
  status?: MessageStatus
  errorKind?: LlmErrorKind
  errorMessage?: string
  /** User-message attachments (previews; large data may be dropped from history persistence) */
  attachments?: Attachment[]
}

/** OpenAI-compatible chat message content (string or multimodal parts) */
export type ChatContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } }

export type ChatMessageContent = string | ChatContentPart[]

export interface ChatApiMessage {
  role: string
  content: ChatMessageContent
}

export type ProviderId =
  | 'browser'
  | 'groq'
  | 'openrouter'
  | 'openai'
  | 'custom'

export interface ProviderModel {
  id: string
  label?: string
  name?: string
}

export interface ProviderConfig {
  id: ProviderId | string
  name: string
  baseURL: string
  defaultModel: string
  models: ProviderModel[]
  headers?: Record<string, string>
  /** When false, API key is optional (local models like Ollama). Default true. */
  requiresApiKey?: boolean
  /** In-browser WebLLM (no network key) */
  isBrowserLocal?: boolean
  /** Short help shown in Settings */
  helpText?: string
  /** One-line label for the provider switcher */
  tagline?: string
  /** Where users get a key / docs */
  docsUrl?: string
  keyPlaceholder?: string
}

export type ContentMode =
  | 'chat'
  | 'blog'
  | 'linkedin'
  | 'twitter'
  | 'product'
  | 'email'
  | 'outline'
  | 'custom'

export interface ContentTemplate {
  id: ContentMode
  name: string
  description: string
  icon: string
  systemPrompt: string
  placeholder: string
  exampleTopic: string
}

/** Quick-fill presets for the Custom OpenAI-compatible provider */

export interface ChatSession {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  messages: Message[]
  mode?: ContentMode
  /** When true, later upserts must not overwrite title with titleFromMessages */
  titleUserSet?: boolean
}

export interface CustomEndpointPreset {
  id: string
  name: string
  baseURL: string
  defaultModel: string
  requiresApiKey: boolean
  helpText: string
}
