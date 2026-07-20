<script setup lang="ts">
import { computed, ref } from 'vue'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import type { Message } from '../types'
import { shareOutput } from '../utils/export'

const props = defineProps<{
  message: Message
}>()

const emit = defineEmits<{
  (e: 'copy'): void
  (e: 'regenerate'): void
  (e: 'toast', message: string): void
}>()

const isUser = computed(() => props.message.role === 'user')
const copied = ref(false)
const shareOpen = ref(false)

const html = computed(() => {
  if (isUser.value) return ''
  try {
    const raw = marked.parse(props.message.content || '', {
      async: false,
    }) as string
    return DOMPurify.sanitize(raw)
  } catch {
    return props.message.content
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
</script>

<template>
  <div
    class="group flex w-full animate-msg-in px-4 md:px-6"
    :class="isUser ? 'justify-end' : 'justify-start'"
  >
    <div class="flex max-w-[90%] flex-col md:max-w-[75%] lg:max-w-[65%]">
      <div
        class="relative rounded-2xl px-4 py-3 text-[15px] leading-relaxed shadow-soft"
        :class="[
          isUser
            ? 'rounded-br-sm bg-brand text-brand-foreground'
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
                📎 {{ a.name }}
              </span>
            </template>
          </div>
          <div class="whitespace-pre-wrap">{{ message.content }}</div>
        </div>
        <div
          v-else
          class="prose prose-sm prose-zinc max-w-none dark:prose-invert prose-p:my-2 prose-headings:my-3 prose-pre:rounded-lg prose-pre:bg-surface-muted prose-code:text-brand prose-a:text-brand"
          v-html="html"
        />

        <span
          v-if="message.isStreaming"
          class="mb-[-2px] ml-0.5 inline-block h-4 w-1.5 animate-pulse rounded-sm bg-current opacity-70"
        />
      </div>

      <div
        v-if="!isUser && !message.isStreaming && message.content"
        class="relative mt-1.5 flex flex-wrap items-center gap-3 text-xs text-ink-muted opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100"
      >
        <button
          type="button"
          class="transition-colors hover:text-brand"
          @click="onCopy"
        >
          {{ copied ? 'Copied ✓' : 'Copy' }}
        </button>
        <button
          type="button"
          class="transition-colors hover:text-brand"
          @click="emit('regenerate')"
        >
          Regenerate
        </button>
        <div class="relative">
          <button
            type="button"
            class="transition-colors hover:text-brand"
            @click="shareOpen = !shareOpen"
          >
            Share
          </button>
          <div
            v-if="shareOpen"
            class="absolute bottom-full left-0 z-20 mb-1 min-w-[9.5rem] rounded-xl border border-line bg-surface-elevated py-1 shadow-glow"
          >
            <button
              type="button"
              class="block w-full px-3 py-1.5 text-left text-xs text-ink hover:bg-surface-muted"
              @click="onShare('copy')"
            >
              Copy markdown
            </button>
            <button
              type="button"
              class="block w-full px-3 py-1.5 text-left text-xs text-ink hover:bg-surface-muted"
              @click="onShare('x')"
            >
              Share on X
            </button>
            <button
              type="button"
              class="block w-full px-3 py-1.5 text-left text-xs text-ink hover:bg-surface-muted"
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
