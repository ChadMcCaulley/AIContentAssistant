<script setup lang="ts">
defineProps<{
  modeLabel?: string
  isDark: boolean
  /** e.g. "Groq · llama-3.3…" */
  connectionLabel?: string
  isConfigured?: boolean
}>()

const emit = defineEmits<{
  (e: 'open-settings'): void
  (e: 'toggle-theme'): void
  (e: 'open-menu'): void
}>()
</script>

<template>
  <header
    class="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface-elevated/80 px-3 py-3 backdrop-blur-md md:px-6"
  >
    <div class="flex min-w-0 items-center gap-2 md:gap-3">
      <button
        type="button"
        class="btn-ghost p-2 md:hidden"
        aria-label="Open menu"
        @click="emit('open-menu')"
      >
        <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="M4 6h16M4 12h16M4 18h16"
          />
        </svg>
      </button>

      <div
        class="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-bold text-white shadow-md md:flex"
      >
        AI
      </div>
      <div class="min-w-0">
        <h1 class="truncate text-sm font-semibold tracking-tight text-ink md:text-base">
          AI Content Assistant
        </h1>
        <p class="truncate text-xs text-ink-muted">
          {{ modeLabel || 'Chat' }}
        </p>
      </div>
    </div>

    <div class="flex shrink-0 items-center gap-1.5 md:gap-2">
      <!-- Connection status -->
      <button
        v-if="connectionLabel"
        type="button"
        class="hidden max-w-[11rem] items-center gap-1.5 truncate rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors sm:inline-flex"
        :class="
          isConfigured
            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
            : 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200'
        "
        :title="isConfigured ? 'Connected — click to change provider' : 'Setup required — open Settings'"
        @click="emit('open-settings')"
      >
        <span
          class="h-1.5 w-1.5 shrink-0 rounded-full"
          :class="isConfigured ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'"
        />
        <span class="truncate">{{
          isConfigured ? connectionLabel : 'Connect AI'
        }}</span>
      </button>

      <button
        type="button"
        class="btn-ghost p-2"
        :title="isDark ? 'Switch to light mode' : 'Switch to dark mode'"
        :aria-label="isDark ? 'Switch to light mode' : 'Switch to dark mode'"
        @click="emit('toggle-theme')"
      >
        <!-- In dark mode: show sun (click → light) -->
        <svg
          v-if="isDark"
          class="h-5 w-5 text-amber-400"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="1.75"
            d="M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z"
          />
        </svg>
        <!-- In light mode: show moon (click → dark) -->
        <svg
          v-else
          class="h-5 w-5 text-indigo-500"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="1.75"
            d="M21.752 15.002A9.72 9.72 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z"
          />
        </svg>
      </button>

      <button
        type="button"
        class="rounded-xl bg-surface-muted px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-line"
        @click="emit('open-settings')"
      >
        Settings
      </button>
    </div>
  </header>
</template>
