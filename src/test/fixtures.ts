import type { ContentTemplate, Message, ProviderConfig } from '../types'

export function makeMessage(partial: Partial<Message> & Pick<Message, 'role' | 'content'>): Message {
  return {
    id: partial.id ?? 'msg-1',
    timestamp: partial.timestamp ?? 1_700_000_000_000,
    ...partial,
  }
}

export const chatTemplate: ContentTemplate = {
  id: 'chat',
  name: 'Free Chat',
  description: 'Open-ended conversation with the AI assistant',
  icon: '💬',
  systemPrompt: 'You are a helpful assistant.',
  placeholder: 'Ask me anything...',
  exampleTopic: '',
}

export const blogTemplate: ContentTemplate = {
  id: 'blog',
  name: 'Blog Post',
  description: 'Well-structured long-form article',
  icon: '📝',
  systemPrompt: 'You write blogs.',
  placeholder: 'Topic...',
  exampleTopic: 'Remote culture',
}

export const browserProvider: ProviderConfig = {
  id: 'browser',
  name: 'Browser AI (no API key)',
  baseURL: 'webllm://local',
  defaultModel: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
  models: [{ id: 'SmolLM2-360M-Instruct-q4f16_1-MLC', label: 'SmolLM2 360M' }],
  requiresApiKey: false,
  isBrowserLocal: true,
  tagline: 'Default · no key',
}

export const groqProvider: ProviderConfig = {
  id: 'groq',
  name: 'Groq (free cloud key)',
  baseURL: 'https://api.groq.com/openai/v1',
  defaultModel: 'llama-3.1-8b-instant',
  models: [{ id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant' }],
  requiresApiKey: true,
  tagline: 'Free cloud key',
  docsUrl: 'https://console.groq.com/keys',
}
