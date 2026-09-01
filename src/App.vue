<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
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
import {
  readComposerDraft,
  writeComposerDraft,
} from './utils/composerDraft'
import {
  readSettingsFromLocation,
  writeSettingsToLocation,
} from './utils/sessionUrl'
import type { Attachment, ContentMode } from './types'
import { DEMO_NOTICE } from './config/demo'

const {
  messages,
  currentMode,
  currentTemplate,
  isStreaming,
  isLoading,
  error,
  errorKind,
  selectedProviderId,
  selectedModel,
  customBaseURL,
  currentProvider,
  isConfigured,
  hasMessages,
  rateLimitFallback,
  justUnlocked,
  usingDemoKey,
  setupRequestId,
  isBrowserProvider,
  webllm,
  CONTENT_TEMPLATES,
  PROVIDER_PRESETS,
  send,
  stop,
  clearHistory,
  startNewChat,
  openSession,
  deleteSession,
  renameSession,
  sessions,
  currentSessionId,
  regenerate,
  saveSettings,
  useBrowserProvider,
  useGroqWithKey,
  getStoredApiKey,
  clearError,
  switchToFallbackModel,
  exportMarkdown,
  preloadBrowserModel,
} = useConversation()

const { isDark, toggleTheme } = useTheme()

const settingsFromUrl = readSettingsFromLocation(
  undefined,
  PROVIDER_PRESETS.map((p) => p.id),
)
const isSettingsOpen = ref(false)
const isSidebarOpen = ref(false)
const inputDraft = ref(readComposerDraft(currentSessionId.value))
const toastMessage = ref<string | null>(null)
const settingsFocusProvider = ref<string | undefined>(
  settingsFromUrl.focusProviderId,
)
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
  const shortModel = model.length > 18 ? model.slice(0, 16) + '...' : model
  if (usingDemoKey.value) {
    return shortModel ? `Demo · ${shortModel}` : 'Demo key'
  }
  if (isBrowserProvider.value) {
    return webllm.isReady.value
      ? 'Browser · ready'
      : webllm.isLoadingModel.value
        ? 'Browser · loading...'
        : 'Browser AI'
  }
  return shortModel ? `${name} · ${shortModel}` : name
})

const requiresSetup = computed(() => !isConfigured.value)

const showModelProgress = computed(
  () => isBrowserProvider.value && webllm.isLoadingModel.value,
)

const modelProgressPct = computed(() =>
  Math.round((webllm.loadProgress.value || 0) * 100),
)

const composerBusy = computed(() => isStreaming.value || isLoading.value)

const composerHint = computed(() => {
  if (composerBusy.value && showModelProgress.value) {
    return 'Downloading the on-device model. Stop cancels this reply (the download can finish in the background).'
  }
  if (composerBusy.value) {
    return 'Generating. Stop keeps any partial text so you can retry.'
  }
  if (showModelProgress.value) {
    return 'Downloading the on-device model. You can keep typing -- send waits until it is ready.'
  }
  return ''
})

const bannerIsRateLimit = computed(() => errorKind.value === 'rate_limit')

function showToast(msg: string) {
  toastMessage.value = msg
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toastMessage.value = null
  }, 3200)
}

watch(inputDraft, (text) => {
  writeComposerDraft(currentSessionId.value, text)
})

watch(currentSessionId, (id) => {
  inputDraft.value = readComposerDraft(id)
})

watch(justUnlocked, (v) => {
  if (v) {
    showToast('First reply unlocked -- try Share or Export as Markdown')
  }
})

onMounted(() => {
  if (settingsFromUrl.open) isSettingsOpen.value = true
})

watch(setupRequestId, (id) => {
  if (id) openSettings()
})

async function handleCopy(content: string) {
  const ok = await copyToClipboard(content)
  showToast(ok ? 'Copied to clipboard' : 'Could not copy')
}

function openSettings(providerId?: string) {
  const known =
    typeof providerId === 'string' &&
    PROVIDER_PRESETS.some((p) => p.id === providerId)
  settingsFocusProvider.value = known ? providerId : undefined
  isSettingsOpen.value = true
  writeSettingsToLocation(true, settingsFocusProvider.value)
}

function setSettingsOpen(open: boolean) {
  if (open) {
    openSettings(settingsFocusProvider.value)
    return
  }
  isSettingsOpen.value = false
  settingsFocusProvider.value = undefined
  writeSettingsToLocation(false)
}

function useExample(text: string) {
  inputDraft.value = text
}

function handleSaveSettings(payload: Parameters<typeof saveSettings>[0]) {
  saveSettings(payload)
  if (payload.providerId === 'browser') {
    showToast('Browser AI selected -- send a message to load the model')
  } else if (payload.apiKey.trim()) {
    showToast('API key saved -- ready to chat')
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

function handleCopyConversation() {
  showToast('Copied to clipboard')
}

function handleSwitchMode(mode: ContentMode) {
  currentMode.value = mode
}

function handleFallback() {
  const label = rateLimitFallback.value?.label
  switchToFallbackModel()
  showToast(label ? `Switched to ${label} -- retrying` : 'Switched to a lighter model -- retrying')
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
  showToast('Browser AI ready -- send a message (first load downloads model)')
}

function handleSelectProvider(id: string) {
  if (id === 'browser') {
    handleUseBrowser()
    return
  }
  openSettings(id)
}

function handleUseGroqKey(key: string) {
  useGroqWithKey(key)
  showToast('Groq free key connected')
}

function handleStop() {
  if (!composerBusy.value) return
  stop()
  showToast('Stopped generation')
}

function handlePreload() {
  void preloadBrowserModel()
  showToast('Downloading browser model...')
}
</script>

<template>
  <div
    class="flex h-dvh max-h-dvh overflow-hidden overscroll-none bg-surface text-ink"
  >
    <a
      href="#composer"
      class="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[80] focus:rounded-lg focus:bg-brand focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-brand-foreground"
    >
      Skip to message composer
    </a>

    <Sidebar
      :mode="currentMode"
      :templates="CONTENT_TEMPLATES"
      :provider-name="currentProvider.name"
      :model-name="selectedModel"
      :open="isSidebarOpen"
      :can-export="hasMessages"
      :messages="messages"
      :sessions="sessions"
      :current-session-id="currentSessionId"
      @update:mode="currentMode = $event"
      @update:open="isSidebarOpen = $event"
      @open-settings="openSettings()"
      @clear="clearHistory"
      @export="handleExport"
      @copy-conversation="handleCopyConversation"
      @new-chat="startNewChat"
      @open-session="openSession"
      @delete-session="deleteSession"
      @rename-session="renameSession"
    />

    <div class="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <Header
        :mode-label="currentTemplate.name"
        :is-dark="isDark"
        :connection-label="connectionLabel"
        :is-configured="isConfigured"
        :providers="PROVIDER_PRESETS"
        :current-provider-id="selectedProviderId"
        :is-loading-model="showModelProgress"
        @toggle-theme="toggleTheme"
        @open-settings="openSettings($event)"
        @open-menu="isSidebarOpen = true"
        @select-provider="handleSelectProvider"
        @new-chat="startNewChat"
      />

      <ModeStrip
        :mode="currentMode"
        :templates="CONTENT_TEMPLATES"
        @update:mode="currentMode = $event"
      />

      <div
        v-if="showModelProgress"
        class="border-b border-brand/25 bg-brand-soft px-4 py-2"
        role="status"
        aria-live="polite"
      >
        <div class="flex items-center justify-between gap-3 text-xs text-ink">
          <span class="min-w-0 truncate font-medium">{{
            webllm.friendlyLoadStatus.value ||
            webllm.loadStatus.value ||
            'Loading browser model...'
          }}</span>
          <span class="shrink-0 tabular-nums text-ink-secondary"
            >{{ modelProgressPct }}%</span
          >
        </div>
        <div
          class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-muted"
          role="progressbar"
          :aria-valuenow="modelProgressPct"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-label="`Browser model download ${modelProgressPct} percent`"
        >
          <div
            class="h-full rounded-full bg-brand transition-all duration-300"
            :style="{ width: `${modelProgressPct}%` }"
          />
        </div>
        <p v-if="webllm.loadStatus.value" class="mt-1 truncate text-[11px] text-ink-secondary">
          {{ webllm.loadStatus.value }}
        </p>
      </div>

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
            @click="openSettings('groq')"
          >
            Free cloud key
          </button>
          <button
            type="button"
            class="text-ink-secondary underline hover:text-ink"
            @click="closeBrowserTip"
          >
            Dismiss
          </button>
        </div>
      </div>

      <div
        v-if="usingDemoKey && !dismissDemoBanner"
        class="flex flex-col gap-2 border-b border-brand/25 bg-brand-soft px-4 py-2 text-sm text-ink sm:flex-row sm:items-center sm:justify-between"
      >
        <span class="min-w-0 text-xs sm:text-sm">{{ DEMO_NOTICE }}</span>
        <div class="flex shrink-0 items-center gap-3">
          <button
            type="button"
            class="text-xs font-semibold text-brand underline"
            @click="openSettings()"
          >
            Use my own key
          </button>
          <button
            type="button"
            class="text-xs text-ink-secondary underline hover:text-ink"
            @click="closeDemoBanner"
          >
            Dismiss
          </button>
        </div>
      </div>

      <div
        v-if="error"
        class="flex flex-col gap-2 border-b px-4 py-2 text-sm sm:flex-row sm:items-center sm:justify-between"
        :class="
          bannerIsRateLimit
            ? 'border-amber-600/35 bg-amber-500/15 text-amber-950 dark:text-amber-100'
            : 'border-danger/30 bg-danger-soft text-danger-foreground'
        "
        role="alert"
      >
        <span class="min-w-0">
          <strong v-if="bannerIsRateLimit" class="font-semibold">Rate limit. </strong>
          {{ error }}
        </span>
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
            @click="regenerate"
          >
            Retry
          </button>
          <button
            v-if="errorKind === 'webgpu'"
            type="button"
            class="text-xs font-medium underline"
            @click="openSettings('groq')"
          >
            Free cloud key
          </button>
          <button
            v-else-if="!isBrowserProvider"
            type="button"
            class="text-xs font-medium underline"
            @click="handleUseBrowser"
          >
            Try Browser AI
          </button>
          <button
            type="button"
            class="text-xs font-medium underline"
            @click="openSettings(errorKind === 'webgpu' ? 'groq' : undefined)"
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
        :is-loading-model="showModelProgress"
        :load-progress="webllm.loadProgress.value"
        :load-status="webllm.friendlyLoadStatus.value"
        :web-gpu-supported="webllm.webGpuSupported.value"
        @copy="handleCopy"
        @regenerate="regenerate"
        @open-settings="openSettings()"
        @use-example="useExample"
        @send-prompt="handleSendPrompt"
        @toast="showToast"
        @switch-mode="handleSwitchMode"
        @use-browser="handleUseBrowser"
        @preload-model="handlePreload"
      />

      <ChatInput
        :is-streaming="composerBusy"
        :placeholder="inputPlaceholder"
        :disabled="false"
        :draft="inputDraft"
        :requires-setup="requiresSetup"
        :status-hint="composerHint"
        @send="handleSend"
        @stop="handleStop"
        @update:draft="inputDraft = $event"
        @toast="showToast"
        @open-settings="openSettings()"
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
      :preferred-provider-id="settingsFocusProvider"
      @update:open="setSettingsOpen($event)"
      @save="handleSaveSettings"
      @use-browser="handleUseBrowser"
      @use-groq-key="handleUseGroqKey"
    />

    <Toast :message="toastMessage" />
  </div>
</template>
