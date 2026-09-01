import { describe, expect, it, vi } from 'vitest'
import { probeOllama } from './ollama'

describe('probeOllama', () => {
  it('returns model names when the tags endpoint succeeds', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ models: [{ name: 'llama3.2' }, { name: '' }, {}] }),
    })
    vi.stubGlobal('fetch', fetchMock)

    await expect(probeOllama('http://localhost:11434/', 50)).resolves.toEqual({
      ok: true,
      models: ['llama3.2'],
    })
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:11434/api/tags',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )
  })

  it('returns not-ok when the server responds with an error status', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) }),
    )
    await expect(probeOllama()).resolves.toEqual({ ok: false, models: [] })
  })

  it('returns not-ok when fetch throws or times out', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    await expect(probeOllama()).resolves.toEqual({ ok: false, models: [] })

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((_url: string, init: RequestInit) => {
        return new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'))
          })
        })
      }),
    )
    await expect(probeOllama('http://localhost:11434', 10)).resolves.toEqual({
      ok: false,
      models: [],
    })
  })
})
