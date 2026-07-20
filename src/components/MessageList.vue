<script setup lang="ts">
import { ref, watch, nextTick, computed } from 'vue'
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
}>()

const container = ref<HTMLElement | null>(null)

const starters = computed(() => {
  const id = props.currentTemplate?.id
  if (!id) return MODE_STARTERS.chat
  return MODE_STARTERS[id] ?? MODE_STARTERS.chat
})

const mode = computed<ContentMode>(
  () => props.currentTemplate?.id ?? 'chat',
)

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
    class="min-h-0 flex-1 overflow-y-auto overscroll-y-contain"
  >
    <!--
      Empty state: single full-height child so we never force overflow.
      my-auto centers when content fits; when it doesn't, margins collapse
      and content starts at the top (scroll only when truly needed).
    -->
    <div
      v-if="messages.length === 0"
      class="flex min-h-full flex-col px-4 py-5 text-center md:px-6 md:py-6"
    >
      <div class="my-auto flex w-full flex-col items-center">
        <div
          class="brand-orb mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-xl text-white shadow-glow md:mb-5 md:h-16 md:w-16 md:text-2xl"
        >
          {{ currentTemplate?.icon || '✨' }}
        </div>
        <h2 class="mb-1.5 text-lg font-semibold tracking-tight text-ink md:mb-2 md:text-xl">
          {{
            currentTemplate && currentTemplate.id !== 'chat'
              ? currentTemplate.name
              : 'What do you want to create?'
          }}
        </h2>
        <p class="mb-1.5 max-w-md text-sm leading-relaxed text-ink-secondary">
          {{
            currentTemplate && currentTemplate.id !== 'chat'
              ? currentTemplate.description
              : 'Chat freely or pick a Content Studio mode — blog, LinkedIn, threads, product copy, and more.'
          }}
        </p>
        <p class="mb-4 max-w-sm text-xs text-ink-muted md:mb-5">
          Keys stay in your browser. Free tiers welcome.
        </p>

        <div
          v-if="!isConfigured"
          class="card mb-4 w-full max-w-md p-3.5 text-left md:mb-5 md:p-4"
        >
          <div class="text-sm font-medium text-ink">Try without signup</div>
          <ol class="mt-2 list-decimal space-y-1 pl-4 text-xs text-ink-secondary">
            <li>
              <strong>Browser AI</strong> — small model on your device (no key).
            </li>
            <li>
              <strong>Free Groq key</strong> — ~60s wizard in Settings for cloud
              quality.
            </li>
            <li><strong>Ollama</strong> — if you already run it locally.</li>
          </ol>
          <div class="mt-3 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              class="btn-primary flex-1"
              @click="emit('use-browser')"
            >
              Use Browser AI
            </button>
            <button
              type="button"
              class="btn-ghost flex-1 border border-line"
              @click="emit('open-settings')"
            >
              Free cloud key
            </button>
          </div>
        </div>
        <div
          v-else-if="isBrowser"
          class="mb-4 max-w-md text-xs text-ink-muted md:mb-5"
        >
          Using <strong class="text-ink">Browser AI</strong> (no API key). First
          reply may take a minute while the model downloads — then it’s cached.
        </div>

        <!-- Starter chips -->
        <div class="mb-5 w-full max-w-lg md:mb-6">
          <p
            class="mb-2 text-[11px] font-medium uppercase tracking-wider text-ink-muted"
          >
            {{ isConfigured ? 'Try a starter' : 'After connecting, try these' }}
          </p>
          <div class="flex flex-wrap justify-center gap-2">
            <button
              v-for="s in starters"
              :key="s.label"
              type="button"
              class="rounded-full border border-line bg-surface-elevated px-3.5 py-2 text-left text-xs font-medium text-ink shadow-soft transition-all hover:border-brand/40 hover:bg-brand-soft hover:text-brand hover:shadow-glow"
              :class="!isConfigured ? 'opacity-80' : ''"
              @click="onStarter(s.prompt)"
            >
              {{ s.label }}
              <span class="ml-1 text-ink-muted">→</span>
            </button>
          </div>
        </div>

        <!-- Offline sample gallery -->
        <SampleGallery
          :mode="mode"
          @use-sample="onSample"
          @switch-mode="emit('switch-mode', $event)"
        />
      </div>
    </div>

    <!-- Messages -->
    <div v-else class="space-y-6 py-6">
      <ChatMessage
        v-for="msg in messages"
        :key="msg.id"
        :message="msg"
        @copy="emit('copy', msg.content)"
        @regenerate="emit('regenerate')"
        @toast="emit('toast', $event)"
      />
      <div class="h-4" />
    </div>
  </div>
</template>
