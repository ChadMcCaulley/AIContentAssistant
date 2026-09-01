import { ref, onUnmounted } from 'vue'

type SpeechRecognitionLike = {
  continuous: boolean
  interimResults: boolean
  lang: string
  start: () => void
  stop: () => void
  abort: () => void
  onresult: ((ev: {
    resultIndex?: number
    results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }>
  }) => void) | null
  onerror: ((ev: { error: string }) => void) | null
  onend: (() => void) | null
}

function getRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike
    webkitSpeechRecognition?: new () => SpeechRecognitionLike
  }
  return w.SpeechRecognition || w.webkitSpeechRecognition || null
}

export function useSpeech() {
  const isSupported = ref(false)
  const isListening = ref(false)
  const error = ref<string | null>(null)
  let recognition: SpeechRecognitionLike | null = null

  if (typeof window !== 'undefined') {
    isSupported.value = Boolean(getRecognitionCtor())
  }

  function stop() {
    try {
      recognition?.stop()
    } catch {
      /* ignore */
    }
    isListening.value = false
  }

  function start(onTranscript: (text: string, isFinal: boolean) => void) {
    error.value = null
    const Ctor = getRecognitionCtor()
    if (!Ctor) {
      error.value = 'Voice input is not supported in this browser.'
      return
    }

    if (isListening.value) {
      stop()
      return
    }

    recognition = new Ctor()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = navigator.language || 'en-US'

    recognition.onresult = (ev) => {
      let interim = ''
      let newFinal = ''
      const startAt = typeof ev.resultIndex === 'number' ? ev.resultIndex : 0
      for (let i = startAt; i < ev.results.length; i++) {
        const r = ev.results[i]
        if (r.isFinal) newFinal += r[0].transcript
        else interim += r[0].transcript
      }
      if (newFinal) onTranscript(newFinal, true)
      if (interim) onTranscript(interim, false)
    }

    recognition.onerror = (ev) => {
      if (ev.error === 'aborted' || ev.error === 'no-speech') return
      if (ev.error === 'not-allowed') {
        error.value = 'Microphone permission denied.'
      } else {
        error.value = `Voice error: ${ev.error}`
      }
      isListening.value = false
    }

    recognition.onend = () => {
      isListening.value = false
    }

    try {
      recognition.start()
      isListening.value = true
    } catch {
      error.value = 'Could not start voice recognition.'
      isListening.value = false
    }
  }

  onUnmounted(() => {
    try {
      recognition?.abort()
    } catch {
      /* ignore */
    }
  })

  return {
    isSupported,
    isListening,
    error,
    start,
    stop,
  }
}
