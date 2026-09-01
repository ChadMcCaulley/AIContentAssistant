<script setup lang="ts">
import type { ContentMode, ContentTemplate } from '../types'

defineProps<{
  mode: ContentMode
  templates: ContentTemplate[]
}>()

const emit = defineEmits<{
  (e: 'update:mode', mode: ContentMode): void
}>()
</script>

<template>
  <!-- Mobile-only quick mode switcher -->
  <div
    class="flex gap-1.5 overflow-x-auto overscroll-x-contain border-b border-line bg-surface-elevated px-3 py-2 scrollbar-none md:hidden"
    role="tablist"
    aria-label="Content modes"
  >
    <button
      v-for="t in templates"
      :key="t.id"
      type="button"
      role="tab"
      :aria-selected="mode === t.id"
      class="shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors"
      :class="
        mode === t.id
          ? 'bg-brand text-brand-foreground shadow-soft'
          : 'bg-surface-muted text-ink-secondary hover:text-ink'
      "
      @click="emit('update:mode', t.id)"
    >
      <span class="mr-1">{{ t.icon }}</span>{{ t.name }}
    </button>
  </div>
</template>
