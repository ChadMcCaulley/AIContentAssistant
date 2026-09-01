<script setup lang="ts">
defineProps<{
  message: string | null
}>()
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0 translate-y-2"
      enter-to-class="opacity-100 translate-y-0"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100 translate-y-0"
      leave-to-class="opacity-0 translate-y-1"
    >
      <div
        v-if="message"
        class="pointer-events-none fixed bottom-6 left-1/2 z-[60] -translate-x-1/2"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        <div
          class="rounded-full border border-line bg-surface-elevated px-4 py-2 text-sm font-medium text-ink shadow-glow"
        >
          {{ message }}
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
