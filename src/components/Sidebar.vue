<script setup lang="ts">
import { computed, ref, watch, onUnmounted } from 'vue'
import type { ContentMode, ContentTemplate } from '../types'
import ConfirmDialog from './ConfirmDialog.vue'

const props = defineProps<{
  mode: ContentMode
  templates: ContentTemplate[]
  providerName: string
  modelName: string
  /** Mobile drawer open state (ignored on md+) */
  open?: boolean
  canExport?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:mode', mode: ContentMode): void
  (e: 'update:open', open: boolean): void
  (e: 'open-settings'): void
  (e: 'clear'): void
  (e: 'export'): void
}>()

const showClearConfirm = ref(false)

const chatTemplate = computed(() =>
  props.templates.find((t) => t.id === 'chat'),
)
const contentTemplates = computed(() =>
  props.templates.filter((t) => t.id !== 'chat'),
)

function selectMode(mode: ContentMode) {
  emit('update:mode', mode)
  emit('update:open', false)
}

function onClear() {
  showClearConfirm.value = true
}

function confirmClear() {
  emit('clear')
  emit('update:open', false)
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.open) emit('update:open', false)
}

watch(
  () => props.open,
  (open) => {
    if (open) {
      document.body.style.overflow = 'hidden'
      window.addEventListener('keydown', onKeydown)
    } else {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKeydown)
    }
  },
)

onUnmounted(() => {
  document.body.style.overflow = ''
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <!-- Mobile backdrop -->
  <Transition
    enter-active-class="transition-opacity duration-200"
    leave-active-class="transition-opacity duration-200"
    enter-from-class="opacity-0"
    leave-to-class="opacity-0"
  >
    <div
      v-if="open"
      class="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm md:hidden"
      aria-hidden="true"
      @click="emit('update:open', false)"
    />
  </Transition>

  <aside
    class="fixed inset-y-0 left-0 z-50 flex h-dvh max-h-dvh w-[min(18rem,88vw)] flex-col overflow-hidden border-r border-line bg-surface-elevated transition-transform duration-250 ease-out md:static md:z-auto md:h-full md:max-h-full md:w-72 md:translate-x-0"
    :class="open ? 'translate-x-0 shadow-glow' : '-translate-x-full md:translate-x-0'"
    :aria-hidden="!open"
  >
    <!-- Logo -->
    <div class="flex items-center justify-between border-b border-line p-4">
      <div class="flex items-center gap-2.5">
        <div
          class="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-bold text-white shadow-md"
        >
          AI
        </div>
        <div>
          <div class="text-sm font-semibold text-ink">Content Assistant</div>
          <div class="text-[11px] text-ink-muted">Portfolio Demo</div>
        </div>
      </div>
      <button
        type="button"
        class="btn-ghost p-2 md:hidden"
        aria-label="Close menu"
        @click="emit('update:open', false)"
      >
        <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="M6 18L18 6M6 6l12 12"
          />
        </svg>
      </button>
    </div>

    <!-- Modes -->
    <div class="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-y-contain p-3">
      <div>
        <div class="section-label">Conversation</div>
        <button
          type="button"
          class="nav-item"
          :class="mode === 'chat' ? 'nav-item-active' : ''"
          @click="selectMode('chat')"
        >
          <span>{{ chatTemplate?.icon || '💬' }}</span>
          <span>Free Chat</span>
        </button>
      </div>

      <div>
        <div class="section-label">Content Studio</div>
        <div class="space-y-0.5">
          <button
            v-for="t in contentTemplates"
            :key="t.id"
            type="button"
            class="nav-item"
            :class="mode === t.id ? 'nav-item-active' : ''"
            @click="selectMode(t.id)"
          >
            <span class="shrink-0">{{ t.icon }}</span>
            <div class="min-w-0">
              <div class="truncate">{{ t.name }}</div>
              <div
                v-if="mode === t.id"
                class="truncate text-[11px] opacity-70"
              >
                {{ t.description }}
              </div>
            </div>
          </button>
        </div>
      </div>
    </div>

    <!-- Footer -->
    <div class="space-y-2 border-t border-line p-3">
      <button
        type="button"
        class="nav-item"
        @click="
          emit('open-settings');
          emit('update:open', false)
        "
      >
        <span class="text-ink-muted">⚙️</span>
        <div class="min-w-0 text-left">
          <div class="truncate font-medium text-ink">{{ providerName }}</div>
          <div class="truncate text-[11px] text-ink-muted">{{ modelName }}</div>
        </div>
      </button>

      <button
        type="button"
        class="btn-ghost w-full justify-start"
        :disabled="!canExport"
        :class="!canExport ? 'opacity-40' : ''"
        @click="
          emit('export');
          emit('update:open', false)
        "
      >
        Export as Markdown
      </button>

      <button type="button" class="btn-danger-ghost w-full justify-start" @click="onClear">
        Clear conversation
      </button>
    </div>
  </aside>

  <ConfirmDialog
    v-model:open="showClearConfirm"
    title="Clear conversation?"
    message="This removes all messages in the current chat. This cannot be undone."
    confirm-label="Clear conversation"
    cancel-label="Keep messages"
    danger
    @confirm="confirmClear"
  />
</template>
