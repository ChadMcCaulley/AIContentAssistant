<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import type { ProviderConfig } from '../types'
import { CUSTOM_ENDPOINT_PRESETS } from '../data/templates'
import { hasDemoKey, DEMO_NOTICE } from '../config/demo'

const props = defineProps<{
  open: boolean
  providers: ProviderConfig[]
  currentProviderId: string
  currentModel: string
  currentBaseUrl: string
  /** User-stored key only (not the demo fallback) */
  apiKey: string
  usingDemoKey?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:open', v: boolean): void
  (
    e: 'save',
    payload: {
      providerId: string
      model: string
      baseURL: string
      apiKey: string
    },
  ): void
}>()

const localProvider = ref(props.currentProviderId)
const localModel = ref(props.currentModel)
const localBaseURL = ref(props.currentBaseUrl)
const localKey = ref(props.apiKey)
const showKey = ref(false)
const showGuide = ref(true)
const keyError = ref('')

watch(
  () => props.open,
  (v) => {
    if (v) {
      localProvider.value = props.currentProviderId
      localModel.value = props.currentModel
      localBaseURL.value = props.currentBaseUrl
      localKey.value = props.apiKey
      showKey.value = false
      keyError.value = ''
    }
  },
)

const selectedProvider = computed(() =>
  props.providers.find((p) => p.id === localProvider.value),
)

const isCustom = computed(() => localProvider.value === 'custom')

const needsApiKey = computed(
  () => selectedProvider.value?.requiresApiKey !== false,
)

const keyRequiredHard = computed(() => {
  if (!needsApiKey.value) return false
  // Demo key can cover empty field
  if (hasDemoKey && !localKey.value.trim()) return false
  return !localKey.value.trim()
})

watch(localProvider, (id, prev) => {
  if (id === prev) return
  const p = props.providers.find((x) => x.id === id)
  if (!p) return
  if (id !== 'custom' && p.defaultModel) {
    localModel.value = p.defaultModel
  }
  keyError.value = ''
})

function applyEndpointPreset(id: string) {
  const preset = CUSTOM_ENDPOINT_PRESETS.find((p) => p.id === id)
  if (!preset) return
  localBaseURL.value = preset.baseURL
  localModel.value = preset.defaultModel
}

function save() {
  keyError.value = ''
  if (isCustom.value && !localBaseURL.value.trim()) {
    keyError.value =
      'Custom providers need a base URL (for example http://localhost:11434/v1).'
    return
  }
  if (needsApiKey.value && !localKey.value.trim() && !hasDemoKey) {
    keyError.value =
      'An API key is required for this provider. Get a free Groq key and paste it below.'
    return
  }
  if (!localModel.value.trim()) {
    keyError.value = 'Please enter or select a model id.'
    return
  }

  emit('save', {
    providerId: localProvider.value,
    model: localModel.value.trim(),
    baseURL: localBaseURL.value.trim(),
    apiKey: localKey.value,
  })
  emit('update:open', false)
}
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
        class="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
      >
        <div
          class="absolute inset-0 bg-black/50 backdrop-blur-sm"
          @click="emit('update:open', false)"
        />

        <div
          class="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-line bg-surface-elevated shadow-2xl sm:rounded-2xl"
        >
          <div class="overflow-y-auto overscroll-y-contain p-5 sm:p-6">
            <h2 id="settings-title" class="text-lg font-semibold text-ink">
              Settings
            </h2>
            <p class="mt-1 text-sm text-ink-secondary">
              <strong class="text-ink">An API key is required</strong> for cloud
              providers. Keys stay in this browser’s
              <code class="text-xs">localStorage</code> only.
            </p>

            <!-- Demo key banner -->
            <div
              v-if="hasDemoKey"
              class="mt-4 rounded-xl border border-brand/30 bg-brand-soft px-3 py-2.5 text-xs leading-relaxed text-ink"
            >
              <p class="font-semibold text-brand">Shared demo key available</p>
              <p class="mt-1 text-ink-secondary">
                {{ DEMO_NOTICE }}
              </p>
              <p
                v-if="usingDemoKey && !localKey.trim()"
                class="mt-1.5 font-medium text-brand"
              >
                Currently using the demo key — paste yours below to replace it.
              </p>
            </div>
            <div
              v-else
              class="mt-4 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2.5 text-xs leading-relaxed text-amber-950 dark:text-amber-100"
            >
              <p class="font-semibold">No demo key is configured on this deploy</p>
              <p class="mt-1 opacity-90">
                You need your own free API key to chat. Create one at
                <a
                  href="https://console.groq.com/keys"
                  target="_blank"
                  rel="noopener"
                  class="font-medium underline"
                  >console.groq.com/keys</a
                >
                (takes ~1 minute), then paste it below.
              </p>
            </div>

            <!-- Guide -->
            <div class="mt-4 rounded-xl border border-line bg-surface-muted/80 p-3">
              <button
                type="button"
                class="flex w-full items-center justify-between text-left text-sm font-medium text-ink"
                @click="showGuide = !showGuide"
              >
                <span>How to connect a provider</span>
                <span class="text-ink-muted">{{ showGuide ? '▾' : '▸' }}</span>
              </button>
              <ol
                v-if="showGuide"
                class="mt-2 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-ink-secondary"
              >
                <li>
                  <strong class="text-ink">Recommended:</strong> Groq free tier —
                  open the docs link, create a key, paste it in
                  <em>API Key</em>.
                </li>
                <li>
                  <strong class="text-ink">Local:</strong> Custom → Ollama / LM
                  Studio preset (API key optional).
                </li>
                <li>
                  <strong class="text-ink">Your own endpoint:</strong> Custom +
                  <code class="rounded bg-surface-elevated px-1">…/v1</code>
                  base URL.
                </li>
              </ol>
            </div>

            <div class="mt-5 space-y-4">
              <div>
                <label class="mb-1.5 block text-sm font-medium text-ink"
                  >Provider</label
                >
                <select v-model="localProvider" class="input-field">
                  <option v-for="p in providers" :key="p.id" :value="p.id">
                    {{ p.name }}
                  </option>
                </select>
                <p
                  v-if="selectedProvider?.helpText"
                  class="mt-1.5 text-xs text-ink-secondary"
                >
                  {{ selectedProvider.helpText }}
                  <a
                    v-if="selectedProvider.docsUrl"
                    :href="selectedProvider.docsUrl"
                    target="_blank"
                    rel="noopener"
                    class="ml-1 font-medium text-brand hover:underline"
                    >Get free API key ↗</a
                  >
                </p>
              </div>

              <div v-if="isCustom" class="space-y-3">
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-ink"
                    >Quick setup</label
                  >
                  <div class="flex flex-wrap gap-2">
                    <button
                      v-for="preset in CUSTOM_ENDPOINT_PRESETS"
                      :key="preset.id"
                      type="button"
                      class="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-brand hover:bg-brand-soft hover:text-brand"
                      @click="applyEndpointPreset(preset.id)"
                    >
                      {{ preset.name }}
                    </button>
                  </div>
                </div>

                <div>
                  <label class="mb-1.5 block text-sm font-medium text-ink"
                    >Base URL</label
                  >
                  <input
                    v-model="localBaseURL"
                    type="url"
                    placeholder="https://api.example.com/v1"
                    class="input-field"
                  />
                </div>
              </div>

              <div>
                <label class="mb-1.5 block text-sm font-medium text-ink"
                  >Model</label
                >
                <select
                  v-if="selectedProvider?.models?.length"
                  v-model="localModel"
                  class="input-field"
                >
                  <option
                    v-for="m in selectedProvider.models"
                    :key="m.id"
                    :value="m.id"
                  >
                    {{ m.label || m.name || m.id }}
                  </option>
                </select>
                <input
                  v-else
                  v-model="localModel"
                  class="input-field"
                  placeholder="model-id (e.g. llama3.2)"
                />
              </div>

              <div>
                <label class="mb-1.5 block text-sm font-medium text-ink">
                  API Key
                  <span
                    v-if="needsApiKey"
                    class="ml-1 rounded bg-danger-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-danger-foreground"
                    >Required</span
                  >
                  <span
                    v-else
                    class="ml-1 font-normal text-ink-muted"
                    >(optional for local)</span
                  >
                </label>
                <div class="relative">
                  <input
                    v-model="localKey"
                    :type="showKey ? 'text' : 'password'"
                    :placeholder="
                      hasDemoKey && !localKey
                        ? 'Leave empty to use demo key — or paste your own'
                        : selectedProvider?.keyPlaceholder || 'Paste API key'
                    "
                    class="input-field pr-16"
                    :class="keyError && keyRequiredHard ? 'ring-2 ring-danger' : ''"
                    autocomplete="off"
                    required
                  />
                  <button
                    type="button"
                    class="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-ink-muted hover:text-ink"
                    @click="showKey = !showKey"
                  >
                    {{ showKey ? 'Hide' : 'Show' }}
                  </button>
                </div>
                <p v-if="keyError" class="mt-1.5 text-xs font-medium text-danger">
                  {{ keyError }}
                </p>
                <p v-else class="mt-1.5 text-xs text-ink-muted">
                  Free keys:
                  <a
                    href="https://console.groq.com/keys"
                    target="_blank"
                    rel="noopener"
                    class="text-brand hover:underline"
                    >Groq</a
                  >
                  ·
                  <a
                    href="https://openrouter.ai/keys"
                    target="_blank"
                    rel="noopener"
                    class="text-brand hover:underline"
                    >OpenRouter</a
                  >
                  — recommended so the demo key isn’t shared by everyone.
                </p>
              </div>
            </div>
          </div>

          <div
            class="flex justify-end gap-2 border-t border-line bg-surface-muted/50 px-5 py-4 sm:px-6"
          >
            <button
              type="button"
              class="btn-ghost"
              @click="emit('update:open', false)"
            >
              Cancel
            </button>
            <button type="button" class="btn-primary" @click="save">
              Save & connect
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
