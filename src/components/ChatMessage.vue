<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import type { Message } from '../types'
import { shareOutput } from '../utils/export'

const props = defineProps<{
  message: Message
  isLast?: boolean
  streamHint?: string
  streamProgress?: number
}>()

const emit = defineEmits<{
  (e: 'copy'): void
  (e: 'regenerate'): void
  (e: 'toast', message: string): void
  (e: 'open-settings'): void
}>()

const isUser = computed(() => props.message.role === 'user')
const copied = ref(false)
const shareOpen = ref(false)
const shareRoot = ref<HTMLElement | null>(null)

const status = computed(() => {
  if (props.message.isStreaming) return 'streaming'
  return props.message.status || 'complete'
})

const isFailed = computed(
  () => status.value === 'error' || status.value === 'rate_limit',
)
const isCancelled = computed(() => status.value === 'cancelled')
const showActions = computed(
  () =>
    !isUser.value &&
    !props.message.isStreaming &&
    (Boolean(props.message.content) || isFailed.value || isCancelled.value),
)

const html = computed(() => {
  if (isUser.value) return ''
  try {
    const raw = marked.parse(props.message.content || '', {
      async: false,
    }) as string
    return DOMPurify.sanitize(raw, {
      USE_PROFILES: { html: true },
      FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form'],
      FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover'],
    })
  } catch {
    return DOMPurify.sanitize(props.message.content || '')
  }
})

function onCopy() {
  emit('copy')
  copied.value = true
  window.setTimeout(() => {
    copied.value = false
  }, 1600)
}

async function onShare(channel: 'x' | 'linkedin' | 'copy') {
  const result = await shareOutput(props.message.content, channel)
  emit('toast', result.message)
  shareOpen.value = false
}

function onDocPointer(e: MouseEvent) {
  if (!shareOpen.value) return
  if (shareRoot.value && !shareRoot.value.contains(e.target as Node)) {
    shareOpen.value = false
  }
}

function onDocKey(e: KeyboardEvent) {
  if (e.key === 'Escape') shareOpen.value = false
}

onMounted(() => {
  document.addEventListener('mousedown', onDocPointer)
  document.addEventListener('keydown', onDocKey)
})
onUnmounted(() => {
  document.removeEventListener('mousedown', onDocPointer)
  document.removeEventListener('keydown', onDocKey)
})
</script>

<template>
  <div
    class="group flex w-full animate-msg-in px-4 md:px-6"
    :class="isUser ? 'justify-end' : 'justify-start'"
    :aria-busy="message.isStreaming ? 'true' : undefined"
  >
    <div class="flex max-w-[90%] flex-col md:max-w-[75%] lg:max-w-[65%]">
      <div
        class="relative rounded-2xl px-4 py-3 text-[15px] leading-relaxed shadow-soft"
        :class="[
          isUser
            ? 'rounded-br-sm bg-brand text-brand-foreground'
            : isFailed
              ? 'rounded-bl-sm border border-danger/40 bg-danger-soft text-ink'
              : isCancelled
                ? 'rounded-bl-sm border border-dashed border-line bg-surface-muted text-ink'
                : 'rounded-bl-sm border border-line bg-surface-elevated text-ink',
        ]"
      >
        <div v-if="isUser" class="space-y-2">
          <div
            v-if="message.attachments?.length"
            class="flex flex-wrap gap-2"
          >
            <template v-for="a in message.attachments" :key="a.id">
              <img
                v-if="a.kind === 'image' && (a.previewUrl || a.data)"
                :src="a.previewUrl || a.data"
                :alt="a.name"
                class="max-h-40 max-w-full rounded-lg border border-white/20 object-cover"
              />
              <span
                v-else
                class="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2 py-1 text-xs"
              >
                File: {{ a.name }}
              </span>
            </template>
          </div>
          <div class="whitespace-pre-wrap">{{ message.content }}</div>
        </div>
        <template v-else>
          <div
            v-if="message.isStreaming && !message.content"
            class="flex items-center gap-2 text-sm text-ink-secondary"
            role="status"
            aria-live="polite"
          >
            <span class="spinner" aria-hidden="true" />
            <span>
              {{ streamHint || 'Thinking...' }}
              <span
                v-if="streamProgress != null && streamProgress < 1"
                class="tabular-nums text-ink-muted"
              >
                {{ Math.round(streamProgress * 100) }}%
              </span>
            </span>
          </div>
          <div
            v-else-if="!message.content && (isFailed || isCancelled)"
            class="space-y-1.5"
          >
            <p class="text-sm font-medium text-ink">
              {{ isCancelled ? 'Generation stopped' : 'Reply failed' }}
            </p>
            <p class="text-sm text-ink-secondary">
              {{ message.errorMessage || 'Something went wrong.' }}
            </p>
          </div>
          <div
            v-else
            class="prose prose-sm prose-zinc max-w-none dark:prose-invert prose-p:my-2 prose-headings:my-3 prose-pre:rounded-lg prose-pre:bg-surface-muted prose-code:text-brand prose-a:text-brand"
            v-html="html"
          />
        </template>

        <span
          v-if="message.isStreaming && message.content"
          class="mb-[-2px] ml-0.5 inline-block h-4 w-1.5 animate-pulse rounded-sm bg-current opacity-70"
          aria-hidden="true"
        />
      </div>

      <div
        v-if="isUser && isLast && !message.isStreaming"
        class="mt-1.5 flex justify-end text-xs text-ink-secondary"
      >
        <button
          type="button"
          class="rounded-md px-1 py-0.5 transition-colors hover:bg-surface-muted hover:text-brand focus-visible:text-brand"
          @click="emit('regenerate')"
        >
          Retry
        </button>
      </div>

      <div
        v-if="!isUser && isFailed && message.content"
        class="mt-1.5 text-xs text-danger-foreground"
        role="status"
      >
        {{ message.errorMessage }}
      </div>
      <div
        v-else-if="!isUser && isCancelled && message.content"
        class="mt-1.5 text-xs text-ink-secondary"
        role="status"
      >
        {{ message.errorMessage }}
      </div>

      <div
        v-if="showActions"
        class="relative mt-1.5 flex flex-wrap items-center gap-3 text-xs text-ink-secondary"
      >
        <button
          v-if="message.content"
          type="button"
          class="rounded-md px-1 py-0.5 transition-colors hover:bg-surface-muted hover:text-brand focus-visible:text-brand"
          @click="onCopy"
        >
          {{ copied ? 'Copied' : 'Copy' }}
        </button>
        <button
          v-if="isLast"
          type="button"
          class="rounded-md px-1 py-0.5 transition-colors hover:bg-surface-muted hover:text-brand focus-visible:text-brand"
          @click="emit('regenerate')"
        >
          {{ isFailed || isCancelled ? 'Retry' : 'Regenerate' }}
        </button>
        <button
          v-if="isFailed"
          type="button"
          class="rounded-md px-1 py-0.5 transition-colors hover:bg-surface-muted hover:text-brand focus-visible:text-brand"
          @click="emit('open-settings')"
        >
          Settings
        </button>
        <div v-if="message.content" ref="shareRoot" class="relative">
          <button
            type="button"
            class="rounded-md px-1 py-0.5 transition-colors hover:bg-surface-muted hover:text-brand focus-visible:text-brand"
            :aria-expanded="shareOpen"
            aria-haspopup="menu"
            @click="shareOpen = !shareOpen"
          >
            Share
          </button>
          <div
            v-if="shareOpen"
            class="absolute bottom-full left-0 z-20 mb-1 min-w-[9.5rem] rounded-xl border border-line bg-surface-elevated py-1 shadow-glow"
            role="menu"
          >
            <button
              type="button"
              class="block w-full px-3 py-1.5 text-left text-xs text-ink hover:bg-surface-muted"
              role="menuitem"
              @click="onShare('copy')"
            >
              Copy markdown
            </button>
            <button
              type="button"
              class="block w-full px-3 py-1.5 text-left text-xs text-ink hover:bg-surface-muted"
              role="menuitem"
              @click="onShare('x')"
            >
              Share on X
            </button>
            <button
              type="button"
              class="block w-full px-3 py-1.5 text-left text-xs text-ink hover:bg-surface-muted"
              role="menuitem"
              @click="onShare('linkedin')"
            >
              LinkedIn (copy + open)
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
