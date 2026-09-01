import { computed, ref, shallowRef } from 'vue'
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
const lastLoadError = ref<string | null>(null)
const engineRef = shallowRef<MLCEngineInterface | null>(null)

let loadPromise: Promise<MLCEngineInterface> | null = null
let loadGeneration = 0

function contentToText(content: ChatMessageContent): string {
  if (typeof content === 'string') return content
  return content
    .map((p) => {
      if (p.type === 'text') return p.text
      if (p.type === 'image_url')
        return '[Image attached -- browser model is text-only; describe the image in words for better results.]'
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

export function humanizeLoadStatus(text: string, progress: number): string {
  if (progress >= 1 && text) return 'Browser model ready'
  const t = (text || '').toLowerCase()
  if (t.includes('cache')) return 'Loading model from this device cache...'
  if (t.includes('fetch') || t.includes('download') || t.includes('xhr'))
    return 'Downloading model weights (first time only)...'
  if (t.includes('shader') || t.includes('gpu') || t.includes('webgpu'))
    return 'Compiling GPU kernels...'
  if (t.includes('start') || t.includes('init')) return 'Starting browser model...'
  return text || 'Loading browser model...'
}

function abortError() {
  return new DOMException('Aborted', 'AbortError')
}

function waitWithAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise
  if (signal.aborted) return Promise.reject(abortError())
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      signal.removeEventListener('abort', onAbort)
      reject(abortError())
    }
    signal.addEventListener('abort', onAbort)
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort)
        resolve(value)
      },
      (err) => {
        signal.removeEventListener('abort', onAbort)
        reject(err)
      },
    )
  })
}

export function useWebLLM() {
  const friendlyLoadStatus = computed(() =>
    humanizeLoadStatus(loadStatus.value, loadProgress.value),
  )

  async function ensureEngine(
    modelId: string,
    signal?: AbortSignal,
  ): Promise<MLCEngineInterface> {
    if (!webGpuSupported.value) {
      throw new Error(
        'WebGPU is not available in this browser. Use Chrome or Edge, or get a free cloud key (Groq) in Settings.',
      )
    }

    if (engineRef.value && loadedModelId.value === modelId && isReady.value) {
      return engineRef.value
    }

    if (loadPromise && loadedModelId.value === modelId) {
      return waitWithAbort(loadPromise, signal)
    }

    isLoadingModel.value = true
    isReady.value = false
    loadProgress.value = 0
    loadStatus.value = 'Starting browser model download...'
    lastLoadError.value = null
    loadedModelId.value = modelId
    const gen = ++loadGeneration

    loadPromise = (async () => {
      const { CreateMLCEngine } = await import('@mlc-ai/web-llm')
      const engine = await CreateMLCEngine(modelId, {
        initProgressCallback: (report) => {
          if (gen !== loadGeneration) return
          loadProgress.value = Math.min(1, Math.max(0, report.progress ?? 0))
          loadStatus.value = report.text || 'Loading model...'
        },
      })
      if (gen !== loadGeneration) return engine
      engineRef.value = engine
      isReady.value = true
      isLoadingModel.value = false
      loadStatus.value = 'Browser model ready'
      loadProgress.value = 1
      return engine
    })().catch((err) => {
      if (gen === loadGeneration) {
        isLoadingModel.value = false
        isReady.value = false
        loadPromise = null
        loadedModelId.value = null
        engineRef.value = null
        lastLoadError.value =
          err instanceof Error ? err.message : 'Browser model failed to load'
      }
      throw err
    })

    return waitWithAbort(loadPromise, signal)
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
    const engine = await ensureEngine(model, options.signal)

    if (options.signal?.aborted) {
      throw abortError()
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
        if (options.signal?.aborted) {
          throw abortError()
        }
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
    if (options.signal?.aborted) {
      throw abortError()
    }
    full = result.choices?.[0]?.message?.content ?? ''
    return typeof full === 'string' ? full : ''
  }

  return {
    loadProgress,
    loadStatus,
    friendlyLoadStatus,
    isReady,
    isLoadingModel,
    webGpuSupported,
    loadedModelId,
    lastLoadError,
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
    lastLoadError,
  }
}
