export type Role = 'system' | 'user' | 'assistant'

export interface Message {
  id: string
  role: Role
  content: string
  timestamp: number
  isStreaming?: boolean
}

export type ProviderId = 'groq' | 'openrouter' | 'openai' | 'custom'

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
  /** Short help shown in Settings */
  helpText?: string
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
export interface CustomEndpointPreset {
  id: string
  name: string
  baseURL: string
  defaultModel: string
  requiresApiKey: boolean
  helpText: string
}
