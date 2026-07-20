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
  CONTENT_TEMPLATES,
  PROVIDER_PRESETS,
  send,
  stop,
  clearHistory,
  regenerate,
  saveSettings,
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
let toastTimer: ReturnType<typeof setTimeout> | null = null

const inputPlaceholder = computed(
  () =>
    currentTemplate.value?.placeholder ||
    'Message the AI Content Assistant...',
)

const connectionLabel = computed(() => {
  const name = currentProvider.value.name
  const model = selectedModel.value || currentProvider.value.defaultModel || ''
  const shortModel = model.length > 22 ? model.slice(0, 20) + '…' : model
  if (usingDemoKey.value) {
    return shortModel ? `Demo · ${shortModel}` : 'Demo key'
  }
  return shortModel ? `${name} · ${shortModel}` : name
})

const requiresSetup = computed(() => !isConfigured.value)

function showToast(msg: string) {
  toastMessage.value = msg
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toastMessage.value = null
  }, 2800)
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
  showToast(
    payload.apiKey.trim()
      ? 'Your API key is saved — ready to chat'
      : usingDemoKey.value || !payload.apiKey.trim()
        ? 'Connected (demo key if configured)'
        : 'Provider connected',
  )
}

function handleSend(text: string, attachments: Attachment[] = []) {
  send(text, attachments)
}

function handleSendPrompt(text: string) {
  if (requiresSetup.value) {
    openSettings()
    showToast('Add an API key in Settings first')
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
        @copy="handleCopy"
        @regenerate="regenerate"
        @open-settings="openSettings"
        @use-example="useExample"
        @send-prompt="handleSendPrompt"
        @toast="showToast"
        @switch-mode="handleSwitchMode"
      />

      <ChatInput
        :is-streaming="isStreaming || isLoading"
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
      @update:open="isSettingsOpen = $event"
      @save="handleSaveSettings"
    />

    <Toast :message="toastMessage" />
  </div>
</template>
