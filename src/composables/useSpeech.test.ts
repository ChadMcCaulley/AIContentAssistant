import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { useSpeech } from './useSpeech'

class FakeRecognition {
  continuous = false
  interimResults = false
  lang = ''
  onresult: ((ev: unknown) => void) | null = null
  onerror: ((ev: { error: string }) => void) | null = null
  onend: (() => void) | null = null
  start = vi.fn()
  stop = vi.fn()
  abort = vi.fn()

  emitResult(
    results: Array<{ transcript: string; isFinal: boolean }>,
    resultIndex = 0,
  ) {
    this.onresult?.({
      resultIndex,
      results: results.map((r) => ({ 0: { transcript: r.transcript }, isFinal: r.isFinal })),
    })
  }
}

const instances: FakeRecognition[] = []

class MockSpeechRecognition extends FakeRecognition {
  constructor() {
    super()
    instances.push(this)
  }
}

function mountSpeech() {
  let api!: ReturnType<typeof useSpeech>
  mount(
    defineComponent({
      setup() {
        api = useSpeech()
        return () => null
      },
    }),
  )
  return api
}

describe('useSpeech', () => {
  it('reports unsupported when the browser has no recognition API', () => {
    const { isSupported, start, error } = mountSpeech()
    expect(isSupported.value).toBe(false)
    start(() => {})
    expect(error.value).toMatch(/not supported/)
  })

  it('starts listening, reports interim and final transcripts, then stops', () => {
    instances.length = 0
    vi.stubGlobal('SpeechRecognition', MockSpeechRecognition)

    const { isSupported, isListening, start, stop } = mountSpeech()
    expect(isSupported.value).toBe(true)

    const onTranscript = vi.fn()
    start(onTranscript)
    const rec = instances[0]
    expect(rec.start).toHaveBeenCalled()
    expect(isListening.value).toBe(true)
    expect(rec.continuous).toBe(true)
    expect(rec.interimResults).toBe(true)

    rec.emitResult([{ transcript: 'hello', isFinal: false }])
    expect(onTranscript).toHaveBeenCalledWith('hello', false)

    rec.emitResult([{ transcript: 'hello world', isFinal: true }])
    expect(onTranscript).toHaveBeenCalledWith('hello world', true)

    stop()
    expect(rec.stop).toHaveBeenCalled()
    expect(isListening.value).toBe(false)
  })

  it('emits only new finals from resultIndex so cumulative results do not duplicate', () => {
    instances.length = 0
    vi.stubGlobal('SpeechRecognition', MockSpeechRecognition)
    const { start } = mountSpeech()
    const onTranscript = vi.fn()
    start(onTranscript)
    const rec = instances[0]
    rec.emitResult([{ transcript: 'hello', isFinal: true }])
    rec.emitResult(
      [
        { transcript: 'hello', isFinal: true },
        { transcript: ' world', isFinal: true },
      ],
      1,
    )
    expect(onTranscript.mock.calls).toEqual([
      ['hello', true],
      [' world', true],
    ])
  })

  it('surfaces microphone permission errors and ignores aborted/no-speech', () => {
    instances.length = 0
    vi.stubGlobal('webkitSpeechRecognition', MockSpeechRecognition)

    const { start, error, isListening } = mountSpeech()
    start(() => {})
    const rec = instances[0]
    rec.onerror?.({ error: 'aborted' })
    expect(error.value).toBeNull()
    rec.onerror?.({ error: 'no-speech' })
    expect(error.value).toBeNull()

    rec.onerror?.({ error: 'not-allowed' })
    expect(error.value).toBe('Microphone permission denied.')
    expect(isListening.value).toBe(false)

    start(() => {})
    instances.at(-1)?.onerror?.({ error: 'audio-capture' })
    expect(error.value).toBe('Voice error: audio-capture')
  })

  it('toggles off when start is called while already listening', () => {
    instances.length = 0
    vi.stubGlobal('SpeechRecognition', MockSpeechRecognition)
    const speech = mountSpeech()
    speech.start(() => {})
    expect(speech.isListening.value).toBe(true)
    speech.start(() => {})
    expect(speech.isListening.value).toBe(false)
    expect(instances[0].stop).toHaveBeenCalled()
  })
})
