<script setup lang="ts">
import { ref, watch, nextTick, computed, onMounted } from 'vue'
import ChatMessage from './ChatMessage.vue'
import SampleGallery from './SampleGallery.vue'
import type { Message, ContentTemplate, ContentMode } from '../types'
import { MODE_STARTERS } from '../data/starters'
import type { SampleCard } from '../data/samples'

const props = defineProps<{
  messages: Message[]
  currentTemplate?: ContentTemplate
  isStreaming: boolean
  isConfigured?: boolean
  isBrowser?: boolean
  isLoadingModel?: boolean
  loadProgress?: number
  loadStatus?: string
  webGpuSupported?: boolean
}>()

const emit = defineEmits<{
  (e: 'copy', content: string): void
  (e: 'regenerate'): void
  (e: 'open-settings'): void
  (e: 'use-example', text: string): void
  (e: 'send-prompt', text: string): void
  (e: 'toast', message: string): void
  (e: 'switch-mode', mode: ContentMode): void
  (e: 'use-browser'): void
  (e: 'preload-model'): void
}>()

const BREAKDOWN_KEY = 'aca:breakdownSeen'
const SAMPLES_KEY = 'aca:showSamples'
const container = ref<HTMLElement | null>(null)
const showSamples = ref(false)
const showFullBreakdown = ref(true)

try {
  showFullBreakdown.value = localStorage.getItem(BREAKDOWN_KEY) !== '1'
} catch {
  showFullBreakdown.value = true
}

try {
  showSamples.value = localStorage.getItem(SAMPLES_KEY) === '1'
} catch {
  showSamples.value = false
}

onMounted(() => {
  try {
    localStorage.setItem(BREAKDOWN_KEY, '1')
  } catch {
    /* ignore */
  }
})

const starters = computed(() => {
  const id = props.currentTemplate?.id
  if (!id) return MODE_STARTERS.chat
  return MODE_STARTERS[id] ?? MODE_STARTERS.chat
})

const mode = computed<ContentMode>(
  () => props.currentTemplate?.id ?? 'chat',
)

const lastStreamingHint = computed(() => {
  if (!props.isLoadingModel) return 'Thinking...'
  return props.loadStatus || 'Downloading the on-device model...'
})

async function scrollToBottom() {
  await nextTick()
  if (container.value) {
    container.value.scrollTo({
      top: container.value.scrollHeight,
      behavior: 'smooth',
    })
  }
}

watch(
  () => props.messages,
  () => {
    scrollToBottom()
  },
  { deep: true },
)

watch(
  () =>
    props.messages.length
      ? props.messages[props.messages.length - 1]?.content
      : '',
  () => {
    if (props.isStreaming) scrollToBottom()
  },
)

function toggleSamples() {
  showSamples.value = !showSamples.value
  try {
    if (showSamples.value) localStorage.setItem(SAMPLES_KEY, '1')
    else localStorage.removeItem(SAMPLES_KEY)
  } catch {
    /* ignore */
  }
}

function onStarter(prompt: string) {
  if (!props.isConfigured) {
    emit('open-settings')
    return
  }
  emit('send-prompt', prompt)
}

function onSample(sample: SampleCard) {
  if (sample.mode !== mode.value) {
    emit('switch-mode', sample.mode)
  }
  if (!props.isConfigured) {
    emit('use-example', sample.prompt)
    emit('open-settings')
    return
  }
  emit('send-prompt', sample.prompt)
}
</script>

<template>
  <div
    ref="container"
    class="min-h-0 flex-1 overscroll-y-contain"
    :class="messages.length === 0 && !showSamples ? 'overflow-hidden' : 'overflow-y-auto'"
    role="log"
    aria-live="polite"
    aria-relevant="additions"
    :aria-busy="isStreaming"
    aria-label="Conversation"
  >
    <div
      v-if="messages.length === 0"
      class="flex h-full min-h-0 flex-col justify-center px-3 py-3 text-center md:px-5"
    >
      <div class="flex w-full flex-col items-center">
        <div
          class="brand-orb mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-sm text-white shadow-glow md:h-10 md:w-10"
          aria-hidden="true"
        >
          {{ currentTemplate?.icon || '*' }}
        </div>
        <h2 class="mb-0.5 text-base font-semibold tracking-tight text-ink md:text-lg">
          {{
            currentTemplate && currentTemplate.id !== 'chat'
              ? currentTemplate.name
              : 'What do you want to create?'
          }}
        </h2>
        <p class="mb-1 max-w-md text-xs leading-snug text-ink-secondary md:text-[13px]">
          {{
            currentTemplate && currentTemplate.id !== 'chat'
              ? currentTemplate.description
              : 'Chat freely or pick a Content Studio mode -- blog, LinkedIn, threads, product copy, and more.'
          }}
        </p>
        <p
          v-if="showFullBreakdown"
          class="mb-2 max-w-sm text-[11px] text-ink-secondary"
        >
          Keys stay in your browser. Browser AI needs no key.
        </p>

        <div
          v-if="!isConfigured"
          class="card mb-2 w-full max-w-md p-2.5 text-left"
        >
          <div class="text-xs font-medium text-ink">Try without signup</div>
          <p class="mt-1 text-[11px] leading-snug text-ink-secondary">
            <strong>Browser AI</strong> on-device (no key) / <strong>Free Groq key</strong> in Settings / <strong>Ollama</strong> if you already run it.
          </p>
          <div class="mt-2 flex gap-2">
            <button
              type="button"
              class="btn-primary flex-1 !px-3 !py-1.5 text-xs"
              @click="emit('use-browser')"
            >
              Use Browser AI
            </button>
            <button
              type="button"
              class="btn-ghost flex-1 border border-line !px-3 !py-1.5 text-xs"
              @click="emit('open-settings')"
            >
              Free cloud key
            </button>
          </div>
        </div>
        <div
          v-else-if="isBrowser && webGpuSupported === false"
          class="card mb-2 w-full max-w-md p-2.5 text-left"
          role="status"
        >
          <p class="text-xs font-medium text-ink">WebGPU not detected</p>
          <p class="mt-0.5 text-[11px] leading-snug text-ink-secondary">
            Browser AI needs Chrome or Edge with WebGPU. Switch to a free Groq
            key to keep chatting.
          </p>
          <button
            type="button"
            class="btn-primary mt-2 !px-3 !py-1.5 text-xs"
            @click="emit('open-settings')"
          >
            Open free cloud key setup
          </button>
        </div>
        <div
          v-else-if="isBrowser"
          class="mb-2 max-w-md text-[11px] leading-snug text-ink-secondary"
        >
          <p v-if="showFullBreakdown">
            Using <strong class="text-ink">Browser AI</strong> (no API key).
            First reply may take a minute while the model downloads -- then it
            is cached.
          </p>
          <button
            v-if="!isLoadingModel"
            type="button"
            class="mt-1 font-medium text-brand underline"
            @click="emit('preload-model')"
          >
            Download model now
          </button>
          <p v-else class="mt-1" role="status">
            {{ loadStatus || 'Downloading model...' }}
            <span class="tabular-nums">
              {{ Math.round((loadProgress || 0) * 100) }}%
            </span>
          </p>
        </div>

        <div class="mb-2 w-full max-w-lg">
          <p
            class="mb-1.5 text-[10px] font-medium uppercase tracking-wider text-ink-secondary"
          >
            {{ isConfigured ? 'Try a starter' : 'After connecting, try these' }}
          </p>
          <div class="flex flex-wrap justify-center gap-1.5">
            <button
              v-for="s in starters"
              :key="s.label"
              type="button"
              class="rounded-full border border-line bg-surface-elevated px-2.5 py-1 text-left text-[11px] font-medium text-ink shadow-soft transition-all hover:border-brand/40 hover:bg-brand-soft hover:text-brand hover:shadow-glow"
              :class="!isConfigured ? 'opacity-80' : ''"
              @click="onStarter(s.prompt)"
            >
              {{ s.label }}
              <span class="ml-1 text-ink-secondary" aria-hidden="true">{{ '\u2192' }}</span>
            </button>
          </div>
        </div>

        <div v-if="showFullBreakdown" class="w-full max-w-lg">
          <button
            type="button"
            class="text-[10px] font-medium uppercase tracking-wider text-ink-secondary underline-offset-2 hover:text-ink hover:underline"
            :aria-expanded="showSamples"
            @click="toggleSamples"
          >
            {{ showSamples ? 'Hide sample outputs' : 'Browse sample outputs' }}
          </button>
          <div v-if="showSamples" class="mt-2">
            <SampleGallery
              :mode="mode"
              @use-sample="onSample"
              @switch-mode="emit('switch-mode', $event)"
            />
          </div>
        </div>
      </div>
    </div>

    <div v-else class="space-y-6 py-6">
      <ChatMessage
        v-for="(msg, index) in messages"
        :key="msg.id"
        :message="msg"
        :is-last="index === messages.length - 1"
        :stream-hint="
          index === messages.length - 1 ? lastStreamingHint : undefined
        "
        :stream-progress="
          index === messages.length - 1 && isLoadingModel
            ? loadProgress
            : undefined
        "
        @copy="emit('copy', msg.content)"
        @regenerate="emit('regenerate')"
        @toast="emit('toast', $event)"
        @open-settings="emit('open-settings')"
      />
      <div class="h-4" />
    </div>
  </div>
</template>
