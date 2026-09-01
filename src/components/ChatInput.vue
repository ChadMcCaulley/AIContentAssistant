<script setup lang="ts">
import { ref, nextTick, watch, computed } from 'vue'
import { useSpeech } from '../composables/useSpeech'
import {
  ACCEPT_ATTACHMENTS,
  filesToAttachments,
} from '../utils/attachments'
import type { Attachment } from '../types'

const props = defineProps<{
  isStreaming: boolean
  placeholder?: string
  disabled?: boolean
  draft?: string
  /** Block send until API key is configured */
  requiresSetup?: boolean
  statusHint?: string
}>()

const emit = defineEmits<{
  (e: 'send', text: string, attachments: Attachment[]): void
  (e: 'stop'): void
  (e: 'update:draft', value: string): void
  (e: 'toast', message: string): void
  (e: 'open-settings'): void
}>()

const input = ref(props.draft ?? '')
const textarea = ref<HTMLTextAreaElement | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const interim = ref('')
const attachments = ref<Attachment[]>([])
const dragOver = ref(false)

const { isSupported, isListening, error: speechError, start, stop: stopSpeech } =
  useSpeech()

const canSend = computed(() => {
  const hasText = Boolean(input.value.trim() || interim.value.trim())
  const hasFiles = attachments.value.length > 0
  return (hasText || hasFiles) && !props.isStreaming && !props.disabled
})

watch(
  () => props.draft,
  (v) => {
    if (v == null) return
    if (v === input.value) return
    input.value = v
    nextTick(() => {
      autoResize()
      if (v) textarea.value?.focus()
    })
  },
)

watch(
  input,
  (v) => {
    emit('update:draft', v)
  },
  { flush: 'sync' },
)

watch(speechError, (e) => {
  if (e) emit('toast', e)
})

function autoResize() {
  if (!textarea.value) return
  textarea.value.style.height = 'auto'
  textarea.value.style.height =
    Math.min(Math.max(textarea.value.scrollHeight, 44), 200) + 'px'
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    submit()
  }
}

function submit() {
  if (props.requiresSetup) {
    emit('open-settings')
    emit('toast', 'Connect Browser AI or add a free key in Settings')
    return
  }
  if (isListening.value) stopSpeech()
  const text = (input.value + (interim.value ? ' ' + interim.value : '')).trim()
  if ((!text && !attachments.value.length) || props.isStreaming || props.disabled)
    return
  const files = [...attachments.value]
  input.value = ''
  interim.value = ''
  attachments.value = []
  emit('update:draft', '')
  emit('send', text, files)
  nextTick(() => {
    if (textarea.value) {
      textarea.value.style.height = '44px'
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

async function addFiles(list: FileList | File[] | null) {
  if (!list || !list.length) return
  const { attachments: next, errors } = await filesToAttachments(
    list,
    attachments.value.length,
  )
  attachments.value = [...attachments.value, ...next]
  for (const err of errors) emit('toast', err)
  if (next.length) emit('toast', `Attached ${next.length} file${next.length > 1 ? 's' : ''}`)
}

function onFileChange(e: Event) {
  const el = e.target as HTMLInputElement
  void addFiles(el.files)
  el.value = ''
}

function removeAttachment(id: string) {
  attachments.value = attachments.value.filter((a) => a.id !== id)
}

function onPaste(e: ClipboardEvent) {
  const items = e.clipboardData?.items
  if (!items) return
  const files: File[] = []
  for (const item of items) {
    if (item.kind === 'file') {
      const f = item.getAsFile()
      if (f) files.push(f)
    }
  }
  if (files.length) {
    e.preventDefault()
    void addFiles(files)
  }
}

function onDrop(e: DragEvent) {
  e.preventDefault()
  dragOver.value = false
  void addFiles(e.dataTransfer?.files || null)
}
</script>

<template>
  <div id="composer" class="border-t border-line bg-surface-elevated p-3 md:p-4">
    <div class="mx-auto max-w-3xl">
      <!-- Setup callout -->
      <div
        v-if="requiresSetup"
        class="mb-3 flex flex-col gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-sm text-amber-900 dark:text-amber-100 sm:flex-row sm:items-center sm:justify-between"
      >
        <p class="min-w-0 text-xs leading-relaxed sm:text-sm">
          <strong class="font-semibold">Connect an AI path.</strong>
          Use Browser AI (no key), a free Groq key (about 1 min), or Ollama.
        </p>
        <button
          type="button"
          class="btn-primary shrink-0 px-3 py-1.5 text-xs"
          @click="emit('open-settings')"
        >
          Open setup
        </button>
      </div>

      <!-- Composer shell -->
      <div
        class="rounded-2xl border bg-surface-muted/60 shadow-soft transition-colors"
        :class="
          dragOver
            ? 'border-brand ring-2 ring-brand/30'
            : 'border-line focus-within:border-brand/50 focus-within:ring-2 focus-within:ring-brand/20'
        "
        @dragover.prevent="dragOver = true"
        @dragleave.prevent="dragOver = false"
        @drop="onDrop"
      >
        <!-- Attachment previews -->
        <div
          v-if="attachments.length"
          class="flex flex-wrap gap-2 border-b border-line px-3 pt-3 pb-2"
        >
          <div
            v-for="a in attachments"
            :key="a.id"
            class="group relative flex items-center gap-2 rounded-xl border border-line bg-surface-elevated px-2 py-1.5 text-xs"
          >
            <img
              v-if="a.kind === 'image' && a.previewUrl"
              :src="a.previewUrl"
              :alt="a.name"
              class="h-10 w-10 rounded-lg object-cover"
            />
            <span
              v-else
              class="flex h-10 w-10 items-center justify-center rounded-lg bg-surface-muted text-base"
              >📄</span
            >
            <span class="max-w-[7rem] truncate text-ink">{{ a.name }}</span>
            <button
              type="button"
              class="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-ink text-[10px] text-ink-inverse opacity-80 hover:opacity-100"
              aria-label="Remove attachment"
              @click="removeAttachment(a.id)"
            >
              ×
            </button>
          </div>
        </div>

        <div class="flex items-end gap-1 p-2 sm:gap-1.5 sm:p-2.5">
          <!-- Attach -->
          <input
            ref="fileInput"
            type="file"
            class="sr-only"
            :accept="ACCEPT_ATTACHMENTS"
            multiple
            aria-hidden="true"
            tabindex="-1"
            @change="onFileChange"
          />
          <button
            type="button"
            class="mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-surface-elevated hover:text-ink disabled:opacity-40"
            title="Attach images or text files"
            aria-label="Attach files"
            :disabled="isStreaming || disabled"
            @click="fileInput?.click()"
          >
            <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="1.75"
                d="M18.375 12.739l-7.693 7.693a4.5 4.5 0 01-6.364-6.364l10.94-10.94A3 3 0 1119.5 7.372L8.552 18.32m.009-.01l-.01.01m5.699-9.941l-7.81 7.81a1.5 1.5 0 002.112 2.13"
              />
            </svg>
          </button>

          <!-- Textarea grows; min height matches buttons -->
          <textarea
            ref="textarea"
            :value="interim ? `${input}${input ? ' ' : ''}${interim}` : input"
            :placeholder="
              dragOver
                ? 'Drop files to attach...'
                : placeholder || 'Message AI Content Assistant...'
            "
            :disabled="isStreaming || disabled"
            rows="1"
            aria-label="Message"
            :aria-busy="isStreaming"
            class="min-h-[40px] max-h-[200px] flex-1 resize-none bg-transparent px-1 py-2 text-sm leading-5 text-ink placeholder:text-ink-secondary focus:outline-none disabled:opacity-60"
            @keydown="handleKeydown"
            @paste="onPaste"
            @input="
              (e) => {
                if (isListening) stopSpeech()
                interim = ''
                input = (e.target as HTMLTextAreaElement).value
                autoResize()
              }
            "
          />

          <!-- Mic -->
          <button
            v-if="isSupported"
            type="button"
            class="mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors disabled:opacity-40"
            :class="
              isListening
                ? 'bg-danger/15 text-danger animate-pulse'
                : 'text-ink-muted hover:bg-surface-elevated hover:text-ink'
            "
            :title="isListening ? 'Stop listening' : 'Voice input'"
            :aria-label="isListening ? 'Stop listening' : 'Voice input'"
            :disabled="isStreaming || disabled"
            @click="toggleMic"
          >
            <svg class="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
              <path
                d="M12 14a3 3 0 003-3V7a3 3 0 10-6 0v4a3 3 0 003 3zm5-3a5 5 0 01-10 0H5a7 7 0 0014 0h-2zm-5 9a1 1 0 01-1-1v-2.07a7.002 7.002 0 01-4.9-3.43l1.74-1a5 5 0 008.32 0l1.74 1A7.002 7.002 0 0113 16.93V19a1 1 0 01-1 1z"
              />
            </svg>
          </button>

          <!-- Send / Stop — same height as other controls -->
          <button
            v-if="!isStreaming"
            type="button"
            class="mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-brand-foreground transition-colors hover:bg-brand-hover disabled:bg-line disabled:text-ink-muted"
            :disabled="!canSend && !requiresSetup"
            :aria-label="requiresSetup ? 'Add API key to send' : 'Send message'"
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
                d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5"
              />
            </svg>
          </button>
          <button
            v-else
            type="button"
            class="mb-0.5 flex h-10 shrink-0 items-center justify-center rounded-xl bg-danger px-3 text-sm font-medium text-white transition-colors hover:opacity-90"
            aria-label="Stop generating"
            @click="emit('stop')"
          >
            Stop
          </button>
        </div>
      </div>

      <p class="mt-2 text-center text-[11px] text-ink-secondary" role="status">
        <template v-if="isListening">
          <span class="font-medium text-danger">Listening...</span>
          tap the mic to stop
        </template>
        <template v-else-if="statusHint">
          {{ statusHint }}
        </template>
        <template v-else>
          Attach, paste image, or drag and drop.
          <kbd
            class="rounded border border-line bg-surface-muted px-1 py-0.5 font-sans text-[10px]"
            >Enter</kbd
          >
          to send
        </template>
      </p>
    </div>
  </div>
</template>
