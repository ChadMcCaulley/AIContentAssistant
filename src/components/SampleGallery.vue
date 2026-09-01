<script setup lang="ts">
import { computed, ref } from 'vue'
import type { ContentMode } from '../types'
import { samplesForMode, type SampleCard } from '../data/samples'

const props = defineProps<{
  mode: ContentMode
}>()

const emit = defineEmits<{
  (e: 'use-sample', sample: SampleCard): void
  (e: 'switch-mode', mode: ContentMode): void
}>()

const expandedId = ref<string | null>(null)

const samples = computed(() => samplesForMode(props.mode))

function keyOf(s: SampleCard) {
  return `${s.mode}-${s.title}`
}

function toggle(s: SampleCard) {
  const k = keyOf(s)
  expandedId.value = expandedId.value === k ? null : k
}
</script>

<template>
  <div class="w-full max-w-2xl">
    <div class="mb-2 flex items-center justify-between gap-2 px-1">
      <p class="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
        Sample outputs
        <span class="font-normal normal-case tracking-normal text-ink-muted">
          {{ '\u2014 browse offline, then run live' }}
        </span>
      </p>
    </div>

    <div class="grid gap-2 sm:grid-cols-2">
      <article
        v-for="s in samples"
        :key="keyOf(s)"
        class="card overflow-hidden text-left transition-shadow hover:shadow-glow"
      >
        <button
          type="button"
          class="w-full p-3 text-left"
          :aria-expanded="expandedId === keyOf(s)"
          @click="toggle(s)"
        >
          <div class="mb-1 flex items-center gap-2">
            <span
              class="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-semibold text-brand"
            >
              {{ s.badge }}
            </span>
            <span class="text-[10px] text-ink-muted">{{
              expandedId === keyOf(s) ? 'Hide' : 'Preview'
            }}</span>
          </div>
          <h3 class="text-sm font-medium text-ink">{{ s.title }}</h3>
          <p class="mt-1 line-clamp-2 text-xs text-ink-secondary">
            {{ s.prompt }}
          </p>
        </button>

        <div
          v-if="expandedId === keyOf(s)"
          class="border-t border-line bg-surface-muted/50 px-3 py-2"
        >
          <pre
            class="max-h-36 overflow-y-auto overscroll-y-contain whitespace-pre-wrap font-sans text-[11px] leading-relaxed text-ink-secondary"
          >{{ s.outputSnippet }}</pre>
          <div class="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              class="rounded-lg bg-brand px-2.5 py-1 text-[11px] font-medium text-brand-foreground hover:bg-brand-hover"
              @click="emit('use-sample', s)"
            >
              Use this prompt
            </button>
            <button
              v-if="s.mode !== mode"
              type="button"
              class="rounded-lg border border-line px-2.5 py-1 text-[11px] text-ink-secondary hover:bg-surface-elevated"
              @click="emit('switch-mode', s.mode)"
            >
              Switch to {{ s.badge }}
            </button>
          </div>
        </div>
      </article>
    </div>
  </div>
</template>
