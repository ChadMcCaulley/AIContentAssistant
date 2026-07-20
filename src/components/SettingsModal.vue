<script setup lang="ts">
import { ref, watch, computed, onMounted } from 'vue'
import type { ProviderConfig } from '../types'
import { CUSTOM_ENDPOINT_PRESETS } from '../data/templates'
import { hasDemoKey, DEMO_NOTICE } from '../config/demo'
import FreeKeyWizard from './FreeKeyWizard.vue'
import { probeOllama } from '../utils/ollama'

const props = defineProps<{
  open: boolean
  providers: ProviderConfig[]
  currentProviderId: string
  currentModel: string
  currentBaseUrl: string
  apiKey: string
  usingDemoKey?: boolean
  webGpuSupported?: boolean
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
  (e: 'use-browser'): void
  (e: 'use-groq-key', key: string): void
}>()

const localProvider = ref(props.currentProviderId)
const localModel = ref(props.currentModel)
const localBaseURL = ref(props.currentBaseUrl)
const localKey = ref(props.apiKey)
const showKey = ref(false)
const showGuide = ref(false)
const keyError = ref('')
const ollamaStatus = ref<'unknown' | 'up' | 'down'>('unknown')
const ollamaModels = ref<string[]>([])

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
      void checkOllama()
    }
  },
)

onMounted(() => {
  void checkOllama()
})

async function checkOllama() {
  const r = await probeOllama()
  ollamaStatus.value = r.ok ? 'up' : 'down'
  ollamaModels.value = r.models
}

const selectedProvider = computed(() =>
  props.providers.find((p) => p.id === localProvider.value),
)

const isCustom = computed(() => localProvider.value === 'custom')
const isBrowser = computed(() => localProvider.value === 'browser')
const isGroq = computed(() => localProvider.value === 'groq')

const needsApiKey = computed(
  () =>
    selectedProvider.value?.requiresApiKey !== false &&
    !selectedProvider.value?.isBrowserLocal,
)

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
  if (id === 'ollama' && ollamaModels.value[0]) {
    localModel.value = ollamaModels.value[0]
  }
}

function useDetectedOllama() {
  localProvider.value = 'custom'
  applyEndpointPreset('ollama')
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
      'An API key is required. Use the free-key wizard above, or switch to Browser AI.'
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

function onWizardApply(key: string) {
  emit('use-groq-key', key)
  emit('update:open', false)
}

function onUseBrowser() {
  emit('use-browser')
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
              Try free without a key (browser model), create a temporary free
              Groq key, or connect Ollama locally.
            </p>

            <!-- Zero-key paths -->
            <div class="mt-4 grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                class="rounded-xl border border-line bg-surface-muted p-3 text-left transition-colors hover:border-brand hover:bg-brand-soft"
                @click="onUseBrowser"
              >
                <div class="text-sm font-semibold text-ink">Browser AI</div>
                <p class="mt-1 text-[11px] text-ink-secondary">
                  No signup. Downloads a small model once (WebGPU).
                  <span v-if="webGpuSupported === false" class="text-danger">
                    WebGPU not detected — use Chrome/Edge or a cloud key.
                  </span>
                </p>
              </button>
              <button
                type="button"
                class="rounded-xl border border-line bg-surface-muted p-3 text-left transition-colors hover:border-brand hover:bg-brand-soft"
                :disabled="ollamaStatus !== 'up'"
                @click="useDetectedOllama"
              >
                <div class="text-sm font-semibold text-ink">
                  Ollama
                  <span
                    v-if="ollamaStatus === 'up'"
                    class="ml-1 text-[10px] font-medium text-emerald-600 dark:text-emerald-400"
                    >detected</span
                  >
                  <span
                    v-else-if="ollamaStatus === 'down'"
                    class="ml-1 text-[10px] font-normal text-ink-muted"
                    >not running</span
                  >
                </div>
                <p class="mt-1 text-[11px] text-ink-secondary">
                  {{
                    ollamaStatus === 'up'
                      ? `Use local server (${ollamaModels[0] || 'model found'})`
                      : 'Install Ollama and run it to enable one-click connect'
                  }}
                </p>
              </button>
            </div>

            <!-- Free cloud key wizard -->
            <div class="mt-4">
              <FreeKeyWizard
                v-model="localKey"
                @apply="onWizardApply"
                @use-browser="onUseBrowser"
              />
            </div>

            <div
              v-if="hasDemoKey"
              class="mt-4 rounded-xl border border-brand/30 bg-brand-soft px-3 py-2.5 text-xs leading-relaxed text-ink"
            >
              <p class="font-semibold text-brand">Host demo key configured</p>
              <p class="mt-1 text-ink-secondary">{{ DEMO_NOTICE }}</p>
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
                    >Docs ↗</a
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
                  placeholder="model-id"
                />
              </div>

              <div v-if="!isBrowser">
                <label class="mb-1.5 block text-sm font-medium text-ink">
                  API Key
                  <span
                    v-if="needsApiKey"
                    class="ml-1 rounded bg-danger-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-danger-foreground"
                    >Required for cloud</span
                  >
                  <span v-else class="ml-1 font-normal text-ink-muted"
                    >(optional)</span
                  >
                </label>
                <div class="relative">
                  <input
                    v-model="localKey"
                    :type="showKey ? 'text' : 'password'"
                    :placeholder="
                      isGroq
                        ? 'gsk_… from free-key wizard'
                        : selectedProvider?.keyPlaceholder || 'API key'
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
                <p v-if="keyError" class="mt-1.5 text-xs font-medium text-danger">
                  {{ keyError }}
                </p>
              </div>
              <p v-else class="text-xs text-ink-muted">
                Browser AI does not use an API key. First reply downloads model
                weights to this device (then cached).
              </p>
            </div>

            <button
              type="button"
              class="mt-4 text-xs text-ink-muted hover:text-ink"
              @click="showGuide = !showGuide"
            >
              {{ showGuide ? 'Hide' : 'Show' }} advanced notes
            </button>
            <ul
              v-if="showGuide"
              class="mt-2 list-disc space-y-1 pl-4 text-xs text-ink-secondary"
            >
              <li>
                We cannot invent cloud API keys for visitors — that requires
                their provider account. The wizard opens Groq’s free signup.
              </li>
              <li>
                Optional host demo key:
                <code class="text-[10px]">VITE_DEMO_API_KEY</code> in
                <code class="text-[10px]">.env.local</code> for portfolio
                deploys.
              </li>
              <li>
                Local Ollama: install from ollama.com, pull a model, click
                Ollama when detected.
              </li>
            </ul>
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
