<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import type { ProviderConfig } from '../types'

defineProps<{
  providers: ProviderConfig[]
  currentId: string
  connectionLabel?: string
  isConfigured?: boolean
  isLoadingModel?: boolean
}>()

const emit = defineEmits<{
  (e: 'select', id: string): void
  (e: 'open-settings', id?: string): void
}>()

const open = ref(false)
const root = ref<HTMLElement | null>(null)

function close() {
  open.value = false
}

function toggle() {
  open.value = !open.value
}

function choose(id: string) {
  close()
  if (id === 'browser') {
    emit('select', id)
    return
  }
  emit('open-settings', id)
}

function onDocPointer(e: MouseEvent) {
  if (!open.value) return
  if (root.value && !root.value.contains(e.target as Node)) close()
}

function onDocKey(e: KeyboardEvent) {
  if (e.key === 'Escape') close()
}

watch(open, (v) => {
  if (v) {
    document.addEventListener('mousedown', onDocPointer)
    document.addEventListener('keydown', onDocKey)
  } else {
    document.removeEventListener('mousedown', onDocPointer)
    document.removeEventListener('keydown', onDocKey)
  }
})

onUnmounted(() => {
  document.removeEventListener('mousedown', onDocPointer)
  document.removeEventListener('keydown', onDocKey)
})

function badge(p: ProviderConfig) {
  if (p.id === 'browser') return 'Default'
  if (p.requiresApiKey === false || p.isBrowserLocal) return 'No key'
  return 'Key'
}
</script>

<template>
  <div ref="root" class="relative hidden sm:block">
    <button
      type="button"
      class="inline-flex max-w-[13rem] items-center gap-1.5 truncate rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors"
      :class="
        isConfigured
          ? 'border-emerald-600/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
          : 'border-amber-600/40 bg-amber-500/15 text-amber-900 dark:text-amber-100'
      "
      :aria-expanded="open"
      aria-haspopup="menu"
      :aria-label="
        isConfigured
          ? `Provider: ${connectionLabel || currentId}. Open to switch.`
          : 'Connect an AI provider'
      "
      @click="toggle"
    >
      <span
        class="h-1.5 w-1.5 shrink-0 rounded-full"
        :class="
          isLoadingModel
            ? 'animate-pulse bg-amber-500'
            : isConfigured
              ? 'bg-emerald-600 dark:bg-emerald-400'
              : 'animate-pulse bg-amber-600'
        "
        aria-hidden="true"
      />
      <span class="truncate">{{
        isConfigured ? connectionLabel || 'Connected' : 'Connect AI'
      }}</span>
      <svg
        class="h-3 w-3 shrink-0 opacity-70"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="2"
          d="M19 9l-7 7-7-7"
        />
      </svg>
    </button>

    <div
      v-if="open"
      class="absolute right-0 z-30 mt-2 w-72 overflow-hidden rounded-2xl border border-line bg-surface-elevated py-1 shadow-glow"
      role="menu"
      aria-label="Switch AI provider"
    >
      <p class="px-3 py-1.5 text-[11px] font-medium uppercase tracking-wider text-ink-secondary">
        Switch provider
      </p>
      <button
        v-for="p in providers"
        :key="p.id"
        type="button"
        role="menuitem"
        class="flex w-full items-start gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-surface-muted"
        :class="p.id === currentId ? 'bg-brand-soft/70' : ''"
        :aria-current="p.id === currentId ? 'true' : undefined"
        @click="choose(p.id)"
      >
        <span
          class="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
          :class="p.id === currentId ? 'bg-brand' : 'bg-line-strong'"
          aria-hidden="true"
        />
        <span class="min-w-0 flex-1">
          <span class="flex items-center gap-2">
            <span class="font-medium text-ink">{{ p.name }}</span>
            <span
              class="rounded-full bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium text-ink-secondary"
            >
              {{ badge(p) }}
            </span>
          </span>
          <span class="mt-0.5 block text-[11px] text-ink-secondary">
            {{ p.tagline || p.helpText }}
          </span>
        </span>
      </button>
      <button
        type="button"
        role="menuitem"
        class="mt-1 w-full border-t border-line px-3 py-2 text-left text-xs font-medium text-brand hover:bg-surface-muted"
        @click="
          close();
          emit('open-settings')
        "
      >
        Open full Settings
      </button>
    </div>
  </div>
</template>
