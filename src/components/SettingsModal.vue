<script setup lang="ts">
import { ref, watch, computed, onMounted, onUnmounted, nextTick } from 'vue'
import type { ProviderConfig } from '../types'
import { CUSTOM_ENDPOINT_PRESETS } from '../data/templates'
import { hasDemoKey, DEMO_NOTICE } from '../config/demo'
import FreeKeyWizard from './FreeKeyWizard.vue'
import { probeOllama } from '../utils/ollama'
import { trapFocus } from '../utils/a11y'

const props = defineProps<{
  open: boolean
  providers: ProviderConfig[]
  currentProviderId: string
  currentModel: string
  currentBaseUrl: string
  apiKey: string
  usingDemoKey?: boolean
  webGpuSupported?: boolean
  preferredProviderId?: string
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
const panelRef = ref<HTMLElement | null>(null)
const closeBtn = ref<HTMLButtonElement | null>(null)

watch(
  () => props.open,
  async (v) => {
    if (v) {
      const next = props.preferredProviderId || props.currentProviderId
      localProvider.value = next
      localBaseURL.value = props.currentBaseUrl
      localKey.value = props.apiKey
      showKey.value = false
      keyError.value = ''
      await nextTick()
      if (next === props.currentProviderId) {
        localModel.value = props.currentModel
      } else {
        const p = props.providers.find((x) => x.id === next)
        if (p?.defaultModel) localModel.value = p.defaultModel
      }
      void checkOllama()
      closeBtn.value?.focus()
      document.addEventListener('keydown', onDialogKey)
    } else {
      document.removeEventListener('keydown', onDialogKey)
    }
  },
)

onMounted(() => {
  void checkOllama()
})

onUnmounted(() => {
  document.removeEventListener('keydown', onDialogKey)
})

function onDialogKey(e: KeyboardEvent) {
  if (!props.open) return
  if (e.key === 'Escape') {
    e.preventDefault()
    emit('update:open', false)
    return
  }
  if (panelRef.value) trapFocus(panelRef.value, e)
}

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

const activeProvider = computed(() =>
  props.providers.find((p) => p.id === props.currentProviderId),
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
  const preset = CUSTOM_ENDPOINT_PRESETS.find((p) => p.id === 'ollama')
  if (!preset) return
  emit('save', {
    providerId: 'custom',
    model: ollamaModels.value[0] || preset.defaultModel,
    baseURL: preset.baseURL,
    apiKey: localKey.value,
  })
  emit('update:open', false)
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

function providerMeta(p: ProviderConfig) {
  if (p.id === 'browser') return 'Default'
  if (p.requiresApiKey === false || p.isBrowserLocal) return 'Optional key'
  return 'API key'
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
        aria-describedby="settings-desc"
      >
        <div
          class="absolute inset-0 bg-black/50 backdrop-blur-sm"
          @click="emit('update:open', false)"
        />

        <div
          ref="panelRef"
          class="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-line bg-surface-elevated shadow-2xl sm:rounded-2xl"
          tabindex="-1"
        >
          <div class="overflow-y-auto overscroll-y-contain p-5 sm:p-6">
            <div class="flex items-start justify-between gap-3">
              <div>
                <h2 id="settings-title" class="text-lg font-semibold text-ink">
                  Settings
                </h2>
                <p id="settings-desc" class="mt-1 text-sm text-ink-secondary">
                  Browser AI is the default (no key). Or create a temporary
                  free Groq key, or connect Ollama locally.
                </p>
              </div>
              <button
                ref="closeBtn"
                type="button"
                class="btn-ghost shrink-0 p-2"
                aria-label="Close settings"
                @click="emit('update:open', false)"
              >
                <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <p
              class="mt-3 rounded-xl border border-line bg-surface-muted/80 px-3 py-2 text-xs text-ink-secondary"
              role="status"
            >
              Currently connected:
              <strong class="text-ink">{{
                activeProvider?.name || currentProviderId
              }}</strong>
            </p>

            <div class="mt-4 grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                class="rounded-xl border p-3 text-left transition-colors hover:border-brand hover:bg-brand-soft"
                :class="
                  currentProviderId === 'browser'
                    ? 'border-brand bg-brand-soft ring-2 ring-brand/25'
                    : 'border-line bg-surface-muted'
                "
                @click="onUseBrowser"
              >
                <div class="flex items-center gap-2 text-sm font-semibold text-ink">
                  Browser AI
                  <span class="rounded-full bg-brand/15 px-1.5 py-0.5 text-[10px] font-medium text-brand">
                    Default
                  </span>
                </div>
                <p class="mt-1 text-[11px] text-ink-secondary">
                  No signup. Downloads a small model once (WebGPU).
                  <span v-if="webGpuSupported === false" class="text-danger">
                    WebGPU not detected -- use Chrome/Edge or a cloud key.
                  </span>
                </p>
              </button>
              <button
                type="button"
                class="rounded-xl border border-line bg-surface-muted p-3 text-left transition-colors hover:border-brand hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-60"
                :disabled="ollamaStatus !== 'up'"
                :aria-disabled="ollamaStatus !== 'up'"
                @click="useDetectedOllama"
              >
                <div class="text-sm font-semibold text-ink">
                  Ollama
                  <span
                    v-if="ollamaStatus === 'up'"
                    class="ml-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-300"
                    >detected</span
                  >
                  <span
                    v-else-if="ollamaStatus === 'down'"
                    class="ml-1 text-[10px] font-normal text-ink-secondary"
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

            <div class="mt-4">
              <FreeKeyWizard
                v-model="localKey"
                @apply="onWizardApply"
                @use-browser="onUseBrowser"
              />
            </div>

            <div
              v-if="hasDemoKey || usingDemoKey"
              class="mt-4 rounded-xl border border-brand/30 bg-brand-soft px-3 py-2.5 text-xs leading-relaxed text-ink"
            >
              <p class="font-semibold text-brand">
                {{ usingDemoKey ? 'Using host demo key' : 'Host demo key configured' }}
              </p>
              <p class="mt-1 text-ink-secondary">{{ DEMO_NOTICE }}</p>
            </div>

            <div class="mt-5 space-y-4">
              <fieldset>
                <legend class="mb-1.5 block text-sm font-medium text-ink">
                  Provider
                </legend>
                <div class="grid gap-2">
                  <label
                    v-for="p in providers"
                    :key="p.id"
                    class="flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors"
                    :class="
                      localProvider === p.id
                        ? 'border-brand bg-brand-soft ring-2 ring-brand/20'
                        : 'border-line bg-surface hover:border-brand/40'
                    "
                  >
                    <input
                      v-model="localProvider"
                      type="radio"
                      class="mt-1 h-4 w-4 shrink-0 accent-indigo-600"
                      name="provider"
                      :value="p.id"
                      :aria-describedby="`provider-help-${p.id}`"
                    />
                    <span class="min-w-0">
                      <span class="flex flex-wrap items-center gap-2">
                        <span class="text-sm font-semibold text-ink">{{
                          p.name
                        }}</span>
                        <span
                          class="rounded-full bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium text-ink-secondary"
                        >
                          {{ providerMeta(p) }}
                        </span>
                        <span
                          v-if="p.id === currentProviderId"
                          class="text-[10px] font-medium text-brand"
                          >Active</span
                        >
                      </span>
                      <span
                        :id="`provider-help-${p.id}`"
                        class="mt-0.5 block text-[11px] text-ink-secondary"
                      >
                        {{ p.tagline || p.helpText }}
                      </span>
                    </span>
                  </label>
                </div>
                <p
                  v-if="selectedProvider?.helpText"
                  class="mt-2 text-xs text-ink-secondary"
                >
                  {{ selectedProvider.helpText }}
                  <a
                    v-if="selectedProvider.docsUrl"
                    :href="selectedProvider.docsUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="ml-1 font-medium text-brand hover:underline"
                    >Docs (opens in new tab)</a
                  >
                </p>
              </fieldset>

              <div v-if="isCustom" class="space-y-3">
                <div>
                  <p id="quick-setup-label" class="mb-1.5 block text-sm font-medium text-ink">
                    Quick setup
                  </p>
                  <div class="flex flex-wrap gap-2" role="group" aria-labelledby="quick-setup-label">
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
                  <label for="settings-base-url" class="mb-1.5 block text-sm font-medium text-ink"
                    >Base URL</label
                  >
                  <input
                    id="settings-base-url"
                    v-model="localBaseURL"
                    type="url"
                    placeholder="https://api.example.com/v1"
                    class="input-field"
                    autocomplete="off"
                  />
                </div>
              </div>

              <div>
                <label for="settings-model" class="mb-1.5 block text-sm font-medium text-ink"
                  >Model</label
                >
                <select
                  v-if="selectedProvider?.models?.length"
                  id="settings-model"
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
                  id="settings-model"
                  v-model="localModel"
                  class="input-field"
                  placeholder="model-id"
                  autocomplete="off"
                />
              </div>

              <div v-if="!isBrowser">
                <label for="settings-api-key" class="mb-1.5 block text-sm font-medium text-ink">
                  API Key
                  <span
                    v-if="needsApiKey"
                    class="ml-1 rounded bg-danger-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-danger-foreground"
                    >Required for cloud</span
                  >
                  <span v-else class="ml-1 font-normal text-ink-secondary"
                    >(optional)</span
                  >
                </label>
                <div class="relative">
                  <input
                    id="settings-api-key"
                    v-model="localKey"
                    :type="showKey ? 'text' : 'password'"
                    :placeholder="
                      isGroq
                        ? 'gsk_... from free-key wizard'
                        : selectedProvider?.keyPlaceholder || 'API key'
                    "
                    class="input-field pr-16"
                    autocomplete="off"
                    spellcheck="false"
                  />
                  <button
                    type="button"
                    class="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-ink-secondary hover:text-ink"
                    :aria-pressed="showKey"
                    :aria-label="showKey ? 'Hide API key' : 'Show API key'"
                    @click="showKey = !showKey"
                  >
                    {{ showKey ? 'Hide' : 'Show' }}
                  </button>
                </div>
              </div>
              <p v-else class="text-xs text-ink-secondary">
                Browser AI does not use an API key. First reply downloads model
                weights to this device (then cached).
              </p>
              <p
                v-if="keyError"
                id="settings-key-error"
                class="text-xs font-medium text-danger"
                role="alert"
              >
                {{ keyError }}
              </p>
            </div>

            <button
              type="button"
              class="mt-4 text-xs text-ink-secondary hover:text-ink"
              :aria-expanded="showGuide"
              @click="showGuide = !showGuide"
            >
              {{ showGuide ? 'Hide' : 'Show' }} advanced notes
            </button>
            <ul
              v-if="showGuide"
              class="mt-2 list-disc space-y-1 pl-4 text-xs text-ink-secondary"
            >
              <li>
                We cannot invent cloud API keys for visitors -- that requires
                their provider account. The wizard opens Groq's free signup.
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
