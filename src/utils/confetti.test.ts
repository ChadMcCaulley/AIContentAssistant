import { describe, expect, it, vi } from 'vitest'
import { burstConfetti } from './confetti'

describe('burstConfetti', () => {
  it('no-ops when document is unavailable', () => {
    const original = globalThis.document
    // @ts-expect-error -- simulate SSR
    delete globalThis.document
    expect(() => burstConfetti()).not.toThrow()
    globalThis.document = original
  })

  it('removes the canvas when 2d context is unavailable', () => {
    const getContext = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(null)
    burstConfetti(10)
    expect(getContext).toHaveBeenCalled()
    expect(document.querySelector('canvas')).toBeNull()
  })

  it('mounts a decorative canvas and cleans it up after the burst', async () => {
    const ctx = {
      setTransform: vi.fn(),
      clearRect: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      fillRect: vi.fn(),
    }
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      ctx as unknown as CanvasRenderingContext2D,
    )
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb: FrameRequestCallback) => {
      cb(performance.now() + 2000)
      return 1
    })

    burstConfetti(1)
    expect(ctx.clearRect).toHaveBeenCalled()
    expect(document.querySelector('canvas')).toBeNull()
  })
})
