<script setup lang="ts">
import { nextTick, ref, watch, onUnmounted } from 'vue'
import { trapFocus } from '../utils/a11y'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    message: string
    confirmLabel?: string
    cancelLabel?: string
    /** Use destructive styling for irreversible actions */
    danger?: boolean
  }>(),
  {
    confirmLabel: 'Confirm',
    cancelLabel: 'Cancel',
    danger: false,
  },
)

const emit = defineEmits<{
  (e: 'update:open', v: boolean): void
  (e: 'confirm'): void
}>()

const cancelBtn = ref<HTMLButtonElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)

function close() {
  emit('update:open', false)
}

function confirm() {
  emit('confirm')
  emit('update:open', false)
}

function onKeydown(e: KeyboardEvent) {
  if (!props.open) return
  if (e.key === 'Escape') {
    e.preventDefault()
    close()
    return
  }
  if (panelRef.value) trapFocus(panelRef.value, e)
}

watch(
  () => props.open,
  async (open) => {
    if (open) {
      window.addEventListener('keydown', onKeydown)
      await nextTick()
      cancelBtn.value?.focus()
    } else {
      window.removeEventListener('keydown', onKeydown)
    }
  },
)

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition-opacity duration-200"
      leave-active-class="transition-opacity duration-150"
      enter-from-class="opacity-0"
      leave-to-class="opacity-0"
    >
      <div
        v-if="open"
        class="fixed inset-0 z-[55] flex items-end justify-center p-0 sm:items-center sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-desc"
      >
        <div
          class="absolute inset-0 bg-black/50 backdrop-blur-sm"
          @click="close"
        />

        <div
          ref="panelRef"
          class="relative w-full max-w-sm animate-fade-in overflow-hidden rounded-t-2xl border border-line bg-surface-elevated shadow-2xl sm:rounded-2xl"
          tabindex="-1"
        >
          <div class="p-5 sm:p-6">
            <div class="flex gap-3">
              <div
                class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                :class="
                  danger
                    ? 'bg-danger-soft text-danger'
                    : 'bg-brand-soft text-brand'
                "
                aria-hidden="true"
              >
                <svg
                  v-if="danger"
                  class="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
                  />
                </svg>
                <svg
                  v-else
                  class="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
              <div class="min-w-0 flex-1 pt-0.5">
                <h2
                  id="confirm-title"
                  class="text-base font-semibold tracking-tight text-ink"
                >
                  {{ title }}
                </h2>
                <p
                  id="confirm-desc"
                  class="mt-1.5 text-sm leading-relaxed text-ink-secondary"
                >
                  {{ message }}
                </p>
              </div>
            </div>

            <div
              class="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"
            >
              <button
                ref="cancelBtn"
                type="button"
                class="btn-ghost border border-line"
                @click="close"
              >
                {{ cancelLabel }}
              </button>
              <button
                type="button"
                class="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors"
                :class="
                  danger
                    ? 'bg-danger text-white hover:opacity-90'
                    : 'bg-brand text-brand-foreground hover:bg-brand-hover'
                "
                @click="confirm"
              >
                {{ confirmLabel }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
