<script setup lang="ts">
import { ref, computed } from 'vue'

const props = defineProps<{
  /** Prefill after paste */
  modelValue?: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', v: string): void
  (e: 'apply', key: string): void
  (e: 'use-browser'): void
}>()

const step = ref(1)
const localKey = ref(props.modelValue || '')
const openedConsole = ref(false)

const canApply = computed(() => localKey.value.trim().length > 8)

function openGroq() {
  window.open('https://console.groq.com/keys', '_blank', 'noopener,noreferrer')
  openedConsole.value = true
  step.value = Math.max(step.value, 2)
}

function nextFromPaste() {
  if (canApply.value) {
    emit('update:modelValue', localKey.value.trim())
    emit('apply', localKey.value.trim())
  }
}
</script>

<template>
  <div class="rounded-xl border border-line bg-surface-muted/70 p-3 sm:p-4">
    <div class="flex items-start justify-between gap-2">
      <div>
        <h3 class="text-sm font-semibold text-ink">
          Free cloud key in ~60 seconds
        </h3>
        <p class="mt-0.5 text-xs text-ink-secondary">
          Groq's free tier is enough for a portfolio demo. You create the key in
          your own account -- we never mint keys for you (that would require your
          login).
        </p>
      </div>
    </div>

    <ol class="mt-3 space-y-2">
      <li
        class="flex gap-2 rounded-lg border px-2.5 py-2 text-xs"
        :class="
          step >= 1
            ? 'border-brand/30 bg-brand-soft/50 text-ink'
            : 'border-line text-ink-secondary'
        "
      >
        <span
          class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand text-[10px] font-bold text-brand-foreground"
          >1</span
        >
        <div class="min-w-0 flex-1">
          <p class="font-medium">Open Groq Console and sign in</p>
          <p class="mt-0.5 text-ink-muted">
            Google / GitHub signup works. Free tier, no credit card for basic
            use.
          </p>
          <button
            type="button"
            class="btn-primary mt-2 px-3 py-1.5 text-xs"
            @click="openGroq"
          >
            {{ openedConsole ? 'Open keys page again' : 'Create free key' }}
          </button>
        </div>
      </li>

      <li
        class="flex gap-2 rounded-lg border px-2.5 py-2 text-xs"
        :class="
          step >= 2 || openedConsole
            ? 'border-brand/30 bg-brand-soft/50 text-ink'
            : 'border-line text-ink-secondary'
        "
      >
        <span
          class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold"
          :class="
            openedConsole
              ? 'bg-brand text-brand-foreground'
              : 'bg-surface-elevated text-ink-muted'
          "
          >2</span
        >
        <div class="min-w-0 flex-1">
          <p class="font-medium">Click "Create API Key", copy it</p>
          <p class="mt-0.5 text-ink-muted">
            Starts with <code class="text-[10px]">gsk_</code>. Treat it like a
            password.
          </p>
        </div>
      </li>

      <li
        class="flex gap-2 rounded-lg border border-line px-2.5 py-2 text-xs text-ink"
      >
        <span
          class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-elevated text-[10px] font-bold text-ink-muted"
          >3</span
        >
        <div class="min-w-0 flex-1">
          <p class="font-medium">Paste here and connect</p>
          <label for="groq-key-input" class="sr-only">Groq API key</label>
          <input
            id="groq-key-input"
            v-model="localKey"
            type="password"
            autocomplete="off"
            placeholder="gsk_..."
            class="input-field mt-2"
            spellcheck="false"
            @focus="step = 3"
            @update:model-value="emit('update:modelValue', String($event))"
          />
          <button
            type="button"
            class="btn-primary mt-2 w-full px-3 py-2 text-xs sm:w-auto"
            :disabled="!canApply"
            @click="nextFromPaste"
          >
            Use this key with Groq
          </button>
        </div>
      </li>
    </ol>

    <p class="mt-3 text-[11px] text-ink-muted">
      Prefer zero signup?
      <button
        type="button"
        class="font-medium text-brand hover:underline"
        @click="emit('use-browser')"
      >
        Run a small model in this browser
      </button>
      (WebGPU, first load downloads weights).
    </p>
  </div>
</template>
