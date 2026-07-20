<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import type { ProviderConfig } from '../types'
import { CUSTOM_ENDPOINT_PRESETS } from '../data/templates'

const props = defineProps<{
  open: boolean
  providers: ProviderConfig[]
  currentProviderId: string
  currentModel: string
  currentBaseUrl: string
  apiKey: string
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

watch(
  () => props.open,
  (v) => {
    if (v) {
      localProvider.value = props.currentProviderId
      localModel.value = props.currentModel
      localBaseURL.value = props.currentBaseUrl
      localKey.value = props.apiKey
      showKey.value = false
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

watch(localProvider, (id, prev) => {
  if (id === prev) return
  const p = props.providers.find((x) => x.id === id)
  if (!p) return
  if (id !== 'custom' && p.defaultModel) {
    localModel.value = p.defaultModel
  }
})

function applyEndpointPreset(id: string) {
  const preset = CUSTOM_ENDPOINT_PRESETS.find((p) => p.id === id)
  if (!preset) return
  localBaseURL.value = preset.baseURL
  localModel.value = preset.defaultModel
  if (!preset.requiresApiKey) {
    // keep existing key; user can clear if they want
  }
}

function save() {
  if (isCustom.value && !localBaseURL.value.trim()) {
    alert('Custom providers need a base URL (for example http://localhost:11434/v1).')
    return
  }
  if (needsApiKey.value && !localKey.value.trim()) {
    alert('This provider requires an API key. Paste it below or pick a local custom endpoint.')
    return
  }
  if (!localModel.value.trim()) {
    alert('Please enter or select a model id.')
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
              Connect an AI provider. Keys stay in this browser’s
              <code class="text-xs">localStorage</code> only — never sent to our
              servers (this app has no backend).
            </p>

            <!-- Quick start guide -->
            <div class="mt-4 rounded-xl border border-line bg-surface-muted/80 p-3">
              <button
                type="button"
                class="flex w-full items-center justify-between text-left text-sm font-medium text-ink"
                @click="showGuide = !showGuide"
              >
                <span>How to add your own AI agent</span>
                <span class="text-ink-muted">{{ showGuide ? '▾' : '▸' }}</span>
              </button>
              <ol
                v-if="showGuide"
                class="mt-2 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-ink-secondary"
              >
                <li>
                  <strong class="text-ink">Built-in cloud:</strong> pick Groq
                  (recommended free tier) or OpenRouter, create a key from the
                  docs link, paste it below.
                </li>
                <li>
                  <strong class="text-ink">Local model:</strong> choose
                  <em>Custom OpenAI-compatible</em>, then use a one-click
                  preset (Ollama / LM Studio). API key optional.
                </li>
                <li>
                  <strong class="text-ink">Your proxy / company API:</strong>
                  Custom + your
                  <code class="rounded bg-surface-elevated px-1">…/v1</code>
                  base URL and model id.
                </li>
                <li>
                  <strong class="text-ink">New content persona (dev):</strong>
                  add a template in
                  <code class="rounded bg-surface-elevated px-1">src/data/templates.ts</code>
                  — see README.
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
                    >Get API key ↗</a
                  >
                </p>
              </div>

              <!-- Custom endpoint helpers -->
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
                  <p class="mt-1 text-xs text-ink-muted">
                    Must be OpenAI-compatible and usually end with
                    <code>/v1</code>. Chat calls hit
                    <code>/v1/chat/completions</code>.
                  </p>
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
                  <span v-if="!needsApiKey" class="font-normal text-ink-muted"
                    >(optional)</span
                  >
                </label>
                <div class="relative">
                  <input
                    v-model="localKey"
                    :type="showKey ? 'text' : 'password'"
                    :placeholder="
                      selectedProvider?.keyPlaceholder || 'API key'
                    "
                    class="input-field pr-16"
                    autocomplete="off"
                  />
                  <button
                    type="button"
                    class="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-ink-muted hover:text-ink"
                    @click="showKey = !showKey"
                  >
                    {{ showKey ? 'Hide' : 'Show' }}
                  </button>
                </div>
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
