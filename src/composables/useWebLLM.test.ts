import { describe, expect, it } from 'vitest'
import { DEFAULT_BROWSER_MODEL, humanizeLoadStatus } from './useWebLLM'

describe('humanizeLoadStatus', () => {
  it('reports ready when progress is complete', () => {
    expect(humanizeLoadStatus('Fetching params', 1)).toBe('Browser model ready')
  })

  it('maps cache, download, GPU, and init phrases to friendly copy', () => {
    expect(humanizeLoadStatus('Loading from cache', 0.2)).toMatch(/cache/i)
    expect(humanizeLoadStatus('Fetching params', 0.1)).toMatch(/Downloading/)
    expect(humanizeLoadStatus('Download weights', 0.4)).toMatch(/Downloading/)
    expect(humanizeLoadStatus('Compiling shaders', 0.7)).toMatch(/GPU/)
    expect(humanizeLoadStatus('WebGPU init', 0.5)).toMatch(/GPU/)
    expect(humanizeLoadStatus('Start engine', 0.05)).toMatch(/Starting/)
    expect(humanizeLoadStatus('Initializing', 0.05)).toMatch(/Starting/)
  })

  it('falls back to the raw or default status', () => {
    expect(humanizeLoadStatus('Custom vendor status', 0.3)).toBe('Custom vendor status')
    expect(humanizeLoadStatus('', 0)).toBe('Loading browser model...')
  })
})

describe('DEFAULT_BROWSER_MODEL', () => {
  it('is the recommended SmolLM2 360M demo id', () => {
    expect(DEFAULT_BROWSER_MODEL).toBe('SmolLM2-360M-Instruct-q4f16_1-MLC')
  })
})
