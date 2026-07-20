<script setup lang="ts">
import { ref, nextTick, watch } from 'vue'
import { useSpeech } from '../composables/useSpeech'

const props = defineProps<{
  isStreaming: boolean
  placeholder?: string
  disabled?: boolean
  draft?: string
}>()

const emit = defineEmits<{
  (e: 'send', text: string): void
  (e: 'stop'): void
  (e: 'update:draft', value: string): void
  (e: 'toast', message: string): void
}>()

const input = ref('')
const textarea = ref<HTMLTextAreaElement | null>(null)
const interim = ref('')
const { isSupported, isListening, error: speechError, start, stop: stopSpeech } =
  useSpeech()

watch(
  () => props.draft,
  (v) => {
    if (v != null && v !== '') {
      input.value = v
      nextTick(() => {
        autoResize()
        textarea.value?.focus()
        emit('update:draft', '')
      })
    }
  },
)

watch(speechError, (e) => {
  if (e) emit('toast', e)
})

function autoResize() {
  if (!textarea.value) return
  textarea.value.style.height = 'auto'
  textarea.value.style.height =
    Math.min(textarea.value.scrollHeight, 200) + 'px'
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    submit()
  }
}

function submit() {
  if (isListening.value) stopSpeech()
  const text = (input.value + (interim.value ? ' ' + interim.value : '')).trim()
  if (!text || props.isStreaming || props.disabled) return
  emit('send', text)
  input.value = ''
  interim.value = ''
  nextTick(() => {
    if (textarea.value) {
      textarea.value.style.height = 'auto'
    }
  })
}

function toggleMic() {
  if (isListening.value) {
    stopSpeech()
    interim.value = ''
    return
  }
  let base = input.value
  start((text, isFinal) => {
    if (isFinal) {
      base = (base + (base && !base.endsWith(' ') ? ' ' : '') + text.trim()).trim()
      input.value = base
      interim.value = ''
      nextTick(autoResize)
    } else {
      interim.value = text.trim()
    }
  })
}
</script>

<template>
  <div class="border-t border-line bg-surface-elevated p-4 md:p-5">
    <div class="mx-auto flex max-w-3xl items-end gap-2 md:gap-3">
      <div class="relative flex-1">
        <textarea
          ref="textarea"
          :value="interim ? `${input}${input ? ' ' : ''}${interim}` : input"
          :placeholder="placeholder || 'Message AI Content Assistant...'"
          :disabled="isStreaming || disabled"
          rows="1"
          class="input-field max-h-[200px] resize-none py-3 pr-12"
          @keydown="handleKeydown"
          @input="
            (e) => {
              if (isListening) stopSpeech()
              interim = ''
              input = (e.target as HTMLTextAreaElement).value
              autoResize()
            }
          "
        />
        <button
          v-if="isSupported"
          type="button"
          class="absolute bottom-2.5 right-2 flex h-8 w-8 items-center justify-center rounded-lg transition-colors"
          :class="
            isListening
              ? 'bg-danger/15 text-danger animate-pulse'
              : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
          "
          :title="isListening ? 'Stop listening' : 'Voice input'"
          :aria-label="isListening ? 'Stop listening' : 'Voice input'"
          :disabled="isStreaming || disabled"
          @click="toggleMic"
        >
          <svg class="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
            <path
              d="M12 14a3 3 0 003-3V7a3 3 0 10-6 0v4a3 3 0 003 3zm5-3a5 5 0 01-10 0H5a7 7 0 0014 0h-2zm-5 9a1 1 0 01-1-1v-2.07a7.002 7.002 0 01-4.9-3.43l1.74-1a5 5 0 008.32 0l1.74 1A7.002 7.002 0 0113 16.93V19a1 1 0 01-1 1z"
            />
          </svg>
        </button>
      </div>

      <button
        v-if="!isStreaming"
        type="button"
        class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand text-brand-foreground transition-colors hover:bg-brand-hover disabled:bg-line disabled:text-ink-muted"
        :disabled="!(input.trim() || interim.trim()) || disabled"
        aria-label="Send message"
        @click="submit"
      >
        <svg
          class="h-5 w-5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
          />
        </svg>
      </button>

      <button
        v-else
        type="button"
        class="h-11 shrink-0 rounded-xl bg-danger px-4 text-sm font-medium text-white transition-colors hover:opacity-90"
        @click="emit('stop')"
      >
        Stop
      </button>
    </div>
    <p class="mt-2 text-center text-[11px] text-ink-muted">
      <template v-if="isListening">
        <span class="font-medium text-danger">Listening…</span> speak, then
        send · click mic to stop
      </template>
      <template v-else>
        <kbd
          class="rounded border border-line bg-surface-muted px-1 py-0.5 font-sans text-[10px]"
          >Enter</kbd
        >
        send ·
        <kbd
          class="rounded border border-line bg-surface-muted px-1 py-0.5 font-sans text-[10px]"
          >Shift+Enter</kbd
        >
        new line
        <span v-if="isSupported"> · mic for voice</span>
      </template>
    </p>
  </div>
</template>
