import { ref, shallowRef } from 'vue'
import type { ChatApiMessage, ChatMessageContent } from '../types'
import type { MLCEngineInterface } from '@mlc-ai/web-llm'

export const BROWSER_MODELS = [
  {
    id: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
    label: 'SmolLM2 360M (fast demo, ~250MB)',
  },
  {
    id: 'SmolLM2-135M-Instruct-q0f16-MLC',
    label: 'SmolLM2 135M (smallest)',
  },
  {
    id: 'Llama-3.2-1B-Instruct-q4f16_1-MLC',
    label: 'Llama 3.2 1B (better quality, larger)',
  },
] as const

export const DEFAULT_BROWSER_MODEL = BROWSER_MODELS[0].id

const loadProgress = ref(0)
const loadStatus = ref('')
const isReady = ref(false)
const isLoadingModel = ref(false)
const webGpuSupported = ref(
  typeof navigator !== 'undefined' && 'gpu' in navigator,
)
const loadedModelId = ref<string | null>(null)
const engineRef = shallowRef<MLCEngineInterface | null>(null)

let loadPromise: Promise<MLCEngineInterface> | null = null

function contentToText(content: ChatMessageContent): string {
  if (typeof content === 'string') return content
  return content
    .map((p) => {
      if (p.type === 'text') return p.text
      if (p.type === 'image_url')
        return '[Image attached — browser model is text-only; describe the image in words for better results.]'
      return ''
    })
    .filter(Boolean)
    .join('\n')
}

function toWebMessages(messages: ChatApiMessage[]) {
  return messages.map((m) => ({
    role: m.role as 'system' | 'user' | 'assistant',
    content: contentToText(m.content),
  }))
}

export function useWebLLM() {
  async function ensureEngine(modelId: string): Promise<MLCEngineInterface> {
    if (!webGpuSupported.value) {
      throw new Error(
        'WebGPU is not available in this browser. Use Chrome/Edge, or get a free cloud key (Groq) in Settings.',
      )
    }

    if (engineRef.value && loadedModelId.value === modelId && isReady.value) {
      return engineRef.value
    }

    if (loadPromise && loadedModelId.value === modelId) {
      return loadPromise
    }

    isLoadingModel.value = true
    isReady.value = false
    loadProgress.value = 0
    loadStatus.value = 'Starting browser model download…'
    loadedModelId.value = modelId

    loadPromise = (async () => {
      const { CreateMLCEngine } = await import('@mlc-ai/web-llm')
      const engine = await CreateMLCEngine(modelId, {
        initProgressCallback: (report) => {
          loadProgress.value = Math.min(1, Math.max(0, report.progress ?? 0))
          loadStatus.value = report.text || 'Loading model…'
        },
      })
      engineRef.value = engine
      isReady.value = true
      isLoadingModel.value = false
      loadStatus.value = 'Browser model ready'
      loadProgress.value = 1
      return engine
    })().catch((err) => {
      isLoadingModel.value = false
      isReady.value = false
      loadPromise = null
      loadedModelId.value = null
      engineRef.value = null
      throw err
    })

    return loadPromise
  }

  async function chatCompletion(options: {
    messages: ChatApiMessage[]
    model: string
    temperature?: number
    max_tokens?: number
    onChunk?: (delta: string) => void
    signal?: AbortSignal
  }): Promise<string> {
    const model = options.model || DEFAULT_BROWSER_MODEL
    const engine = await ensureEngine(model)

    if (options.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError')
    }

    const messages = toWebMessages(options.messages)
    const stream = typeof options.onChunk === 'function'
    let full = ''

    if (stream) {
      const asyncChunk = await engine.chat.completions.create({
        messages,
        stream: true,
        temperature: options.temperature ?? 0.7,
        max_tokens: options.max_tokens ?? 1024,
      })

      for await (const chunk of asyncChunk) {
        if (options.signal?.aborted) break
        const delta = chunk.choices?.[0]?.delta?.content
        if (delta) {
          full += delta
          options.onChunk!(delta)
        }
      }
      return full
    }

    const result = await engine.chat.completions.create({
      messages,
      stream: false,
      temperature: options.temperature ?? 0.7,
      max_tokens: options.max_tokens ?? 1024,
    })
    full = result.choices?.[0]?.message?.content ?? ''
    return typeof full === 'string' ? full : ''
  }

  return {
    loadProgress,
    loadStatus,
    isReady,
    isLoadingModel,
    webGpuSupported,
    loadedModelId,
    ensureEngine,
    chatCompletion,
    BROWSER_MODELS,
    DEFAULT_BROWSER_MODEL,
  }
}

export function getWebLLMProgress() {
  return {
    loadProgress,
    loadStatus,
    isReady,
    isLoadingModel,
    webGpuSupported,
    loadedModelId,
  }
}
