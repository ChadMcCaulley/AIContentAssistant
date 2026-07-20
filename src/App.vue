<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import Header from './components/Header.vue'
import Sidebar from './components/Sidebar.vue'
import ModeStrip from './components/ModeStrip.vue'
import MessageList from './components/MessageList.vue'
import ChatInput from './components/ChatInput.vue'
import SettingsModal from './components/SettingsModal.vue'
import Toast from './components/Toast.vue'
import { useConversation } from './composables/useConversation'
import { useTheme } from './composables/useTheme'
import { copyToClipboard } from './utils/clipboard'
import type { Attachment, ContentMode } from './types'
import { DEMO_NOTICE } from './config/demo'

const {
  messages,
  currentMode,
  currentTemplate,
  isStreaming,
  isLoading,
  error,
  selectedProviderId,
  selectedModel,
  customBaseURL,
  currentProvider,
  isConfigured,
  hasMessages,
  rateLimitFallback,
  justUnlocked,
  usingDemoKey,
  needsApiKeySetup,
  isBrowserProvider,
  webllm,
  CONTENT_TEMPLATES,
  PROVIDER_PRESETS,
  send,
  stop,
  clearHistory,
  regenerate,
  saveSettings,
  useBrowserProvider,
  useGroqWithKey,
  getStoredApiKey,
  clearError,
  switchToFallbackModel,
  exportMarkdown,
} = useConversation()

const { isDark, toggleTheme } = useTheme()

const isSettingsOpen = ref(false)
const isSidebarOpen = ref(false)
const inputDraft = ref('')
const toastMessage = ref<string | null>(null)
const dismissDemoBanner = ref(
  localStorage.getItem('aca:dismissDemoBanner') === '1',
)
const dismissBrowserTip = ref(
  localStorage.getItem('aca:dismissBrowserTip') === '1',
)
let toastTimer: ReturnType<typeof setTimeout> | null = null

const inputPlaceholder = computed(
  () =>
    currentTemplate.value?.placeholder ||
    'Message the AI Content Assistant...',
)

const connectionLabel = computed(() => {
  const name = currentProvider.value.name
  const model = selectedModel.value || currentProvider.value.defaultModel || ''
  const shortModel = model.length > 18 ? model.slice(0, 16) + '…' : model
  if (usingDemoKey.value) {
    return shortModel ? `Demo · ${shortModel}` : 'Demo key'
  }
  if (isBrowserProvider.value) {
    return webllm.isReady.value
      ? `Browser · ready`
      : webllm.isLoadingModel.value
        ? `Browser · loading…`
        : `Browser AI`
  }
  return shortModel ? `${name} · ${shortModel}` : name
})

const requiresSetup = computed(() => !isConfigured.value)

const showModelProgress = computed(
  () => isBrowserProvider.value && webllm.isLoadingModel.value,
)

function showToast(msg: string) {
  toastMessage.value = msg
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toastMessage.value = null
  }, 3200)
}

watch(justUnlocked, (v) => {
  if (v) {
    showToast('First reply unlocked — try Share or Export as Markdown')
  }
})

watch(needsApiKeySetup, (v) => {
  if (v) isSettingsOpen.value = true
})

async function handleCopy(content: string) {
  const ok = await copyToClipboard(content)
  showToast(ok ? 'Copied to clipboard' : 'Could not copy')
}

function openSettings() {
  isSettingsOpen.value = true
}

function useExample(text: string) {
  inputDraft.value = text
}

function handleSaveSettings(payload: Parameters<typeof saveSettings>[0]) {
  saveSettings(payload)
  if (payload.providerId === 'browser') {
    showToast('Browser AI selected — send a message to load the model')
  } else if (payload.apiKey.trim()) {
    showToast('API key saved — ready to chat')
  } else {
    showToast('Provider connected')
  }
}

function handleSend(text: string, attachments: Attachment[] = []) {
  send(text, attachments)
}

function handleSendPrompt(text: string) {
  if (requiresSetup.value) {
    openSettings()
    showToast('Connect Browser AI or add a free key first')
    return
  }
  send(text)
}

function handleExport() {
  if (!hasMessages.value) {
    showToast('Nothing to export yet')
    return
  }
  exportMarkdown()
  showToast('Downloaded Markdown export')
}

function handleSwitchMode(mode: ContentMode) {
  currentMode.value = mode
}

function handleFallback() {
  const label = rateLimitFallback.value?.label
  switchToFallbackModel()
  showToast(label ? `Switched to ${label}` : 'Switched to a lighter model')
}

function closeDemoBanner() {
  dismissDemoBanner.value = true
  localStorage.setItem('aca:dismissDemoBanner', '1')
}

function closeBrowserTip() {
  dismissBrowserTip.value = true
  localStorage.setItem('aca:dismissBrowserTip', '1')
}

function handleUseBrowser() {
  useBrowserProvider()
  showToast('Browser AI ready — send a message (first load downloads model)')
}

function handleUseGroqKey(key: string) {
  useGroqWithKey(key)
  showToast('Groq free key connected')
}
</script>

<template>
  <div
    class="flex h-dvh max-h-dvh overflow-hidden overscroll-none bg-surface text-ink"
  >
    <Sidebar
      :mode="currentMode"
      :templates="CONTENT_TEMPLATES"
      :provider-name="currentProvider.name"
      :model-name="selectedModel"
      :open="isSidebarOpen"
      :can-export="hasMessages"
      @update:mode="currentMode = $event"
      @update:open="isSidebarOpen = $event"
      @open-settings="openSettings"
      @clear="clearHistory"
      @export="handleExport"
    />

    <div class="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <Header
        :mode-label="currentTemplate.name"
        :is-dark="isDark"
        :connection-label="connectionLabel"
        :is-configured="isConfigured"
        @toggle-theme="toggleTheme"
        @open-settings="openSettings"
        @open-menu="isSidebarOpen = true"
      />

      <ModeStrip
        :mode="currentMode"
        :templates="CONTENT_TEMPLATES"
        @update:mode="currentMode = $event"
      />

      <!-- Browser model download progress -->
      <div
        v-if="showModelProgress"
        class="border-b border-brand/25 bg-brand-soft px-4 py-2"
      >
        <div class="flex items-center justify-between gap-3 text-xs text-ink">
          <span class="min-w-0 truncate font-medium">{{
            webllm.loadStatus.value || 'Loading browser model…'
          }}</span>
          <span class="shrink-0 tabular-nums text-ink-muted"
            >{{ Math.round((webllm.loadProgress.value || 0) * 100) }}%</span
          >
        </div>
        <div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-muted">
          <div
            class="h-full rounded-full bg-brand transition-all duration-300"
            :style="{
              width: `${Math.round((webllm.loadProgress.value || 0) * 100)}%`,
            }"
          />
        </div>
      </div>

      <!-- Browser tip -->
      <div
        v-else-if="isBrowserProvider && !dismissBrowserTip && !webllm.isReady.value"
        class="flex flex-col gap-2 border-b border-line bg-surface-muted/80 px-4 py-2 text-xs text-ink-secondary sm:flex-row sm:items-center sm:justify-between"
      >
        <span class="min-w-0">
          <strong class="text-ink">No API key needed.</strong>
          First message downloads a small on-device model (Chrome/Edge +
          WebGPU). For stronger replies, grab a free Groq key in Settings.
        </span>
        <div class="flex shrink-0 items-center gap-3">
          <button
            type="button"
            class="font-semibold text-brand underline"
            @click="openSettings"
          >
            Free cloud key
          </button>
          <button
            type="button"
            class="text-ink-muted underline"
            @click="closeBrowserTip"
          >
            Dismiss
          </button>
        </div>
      </div>

      <!-- Demo key encouragement -->
      <div
        v-if="usingDemoKey && !dismissDemoBanner"
        class="flex flex-col gap-2 border-b border-brand/25 bg-brand-soft px-4 py-2 text-sm text-ink sm:flex-row sm:items-center sm:justify-between"
      >
        <span class="min-w-0 text-xs sm:text-sm">{{ DEMO_NOTICE }}</span>
        <div class="flex shrink-0 items-center gap-3">
          <button
            type="button"
            class="text-xs font-semibold text-brand underline"
            @click="openSettings"
          >
            Use my own key
          </button>
          <button
            type="button"
            class="text-xs text-ink-muted underline"
            @click="closeDemoBanner"
          >
            Dismiss
          </button>
        </div>
      </div>

      <div
        v-if="error"
        class="flex flex-col gap-2 border-b border-danger/30 bg-danger-soft px-4 py-2 text-sm text-danger-foreground sm:flex-row sm:items-center sm:justify-between"
      >
        <span class="min-w-0">{{ error }}</span>
        <div class="flex shrink-0 flex-wrap items-center gap-3">
          <button
            v-if="rateLimitFallback"
            type="button"
            class="rounded-lg bg-brand px-2.5 py-1 text-xs font-medium text-brand-foreground hover:bg-brand-hover"
            @click="handleFallback"
          >
            Switch to {{ rateLimitFallback.label }}
          </button>
          <button
            v-if="!isBrowserProvider"
            type="button"
            class="text-xs font-medium underline"
            @click="handleUseBrowser"
          >
            Try Browser AI
          </button>
          <button
            type="button"
            class="text-xs font-medium underline"
            @click="openSettings"
          >
            Settings
          </button>
          <button type="button" class="text-xs underline" @click="clearError">
            Dismiss
          </button>
        </div>
      </div>

      <MessageList
        :messages="messages"
        :current-template="currentTemplate"
        :is-streaming="isStreaming"
        :is-configured="isConfigured"
        :is-browser="isBrowserProvider"
        @copy="handleCopy"
        @regenerate="regenerate"
        @open-settings="openSettings"
        @use-example="useExample"
        @send-prompt="handleSendPrompt"
        @toast="showToast"
        @switch-mode="handleSwitchMode"
        @use-browser="handleUseBrowser"
      />

      <ChatInput
        :is-streaming="isStreaming || isLoading || showModelProgress"
        :placeholder="inputPlaceholder"
        :disabled="false"
        :draft="inputDraft"
        :requires-setup="requiresSetup"
        @send="handleSend"
        @stop="stop"
        @update:draft="inputDraft = $event"
        @toast="showToast"
        @open-settings="openSettings"
      />
    </div>

    <SettingsModal
      :open="isSettingsOpen"
      :providers="PROVIDER_PRESETS"
      :current-provider-id="selectedProviderId"
      :current-model="selectedModel"
      :current-base-url="customBaseURL"
      :api-key="getStoredApiKey()"
      :using-demo-key="usingDemoKey"
      :web-gpu-supported="webllm.webGpuSupported.value"
      @update:open="isSettingsOpen = $event"
      @save="handleSaveSettings"
      @use-browser="handleUseBrowser"
      @use-groq-key="handleUseGroqKey"
    />

    <Toast :message="toastMessage" />
  </div>
</template>
