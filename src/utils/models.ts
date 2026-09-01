/** Lighter models to suggest when free-tier rate limits hit */
export const FALLBACK_MODELS: Record<string, { id: string; label: string }> = {
  'Llama-3.2-1B-Instruct-q4f16_1-MLC': {
    id: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
    label: 'SmolLM2 360M',
  },
  'llama-3.3-70b-versatile': {
    id: 'llama-3.1-8b-instant',
    label: 'Llama 3.1 8B Instant',
  },
  'meta-llama/llama-4-scout-17b-16e-instruct': {
    id: 'llama-3.1-8b-instant',
    label: 'Llama 3.1 8B Instant',
  },
  'qwen/qwen3-32b': {
    id: 'llama-3.1-8b-instant',
    label: 'Llama 3.1 8B Instant',
  },
  'meta-llama/llama-3.3-70b-instruct:free': {
    id: 'google/gemma-2-9b-it:free',
    label: 'Gemma 2 9B (free)',
  },
  'gpt-4o': {
    id: 'gpt-4o-mini',
    label: 'GPT-4o mini',
  },
}

export const DEFAULT_LIGHT_MODEL = {
  id: 'llama-3.1-8b-instant',
  label: 'Llama 3.1 8B Instant',
}

export function getFallbackModel(currentModel: string): { id: string; label: string } | null {
  if (FALLBACK_MODELS[currentModel]) return FALLBACK_MODELS[currentModel]
  // Already on a light model
  if (currentModel.includes('8b') || currentModel.includes('mini') || currentModel.includes('instant')) {
    return null
  }
  // Generic suggestion for Groq-style setups
  if (!currentModel.includes('/')) {
    return DEFAULT_LIGHT_MODEL
  }
  return null
}

export function isRateLimitError(message: string): boolean {
  const m = message.toLowerCase()
  return m.includes('rate limit') || m.includes('429') || m.includes('too many requests')
}
