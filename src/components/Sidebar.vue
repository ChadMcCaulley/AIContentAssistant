<script setup lang="ts">
import { computed, ref, watch, onMounted, onUnmounted } from 'vue'
import type { ContentMode, ContentTemplate, ChatSession, Message } from '../types'
import ConfirmDialog from './ConfirmDialog.vue'
import { copyToClipboard } from '../utils/clipboard'
import { messagesToMarkdown } from '../utils/export'
import { sessionSharePath } from '../utils/sessionUrl'

const props = defineProps<{
  mode: ContentMode
  templates: ContentTemplate[]
  providerName: string
  modelName: string
  /** Mobile drawer open state (ignored on md+) */
  open?: boolean
  canExport?: boolean
  messages?: Message[]
  sessions?: ChatSession[]
  currentSessionId?: string | null
}>()

const emit = defineEmits<{
  (e: 'update:mode', mode: ContentMode): void
  (e: 'update:open', open: boolean): void
  (e: 'open-settings'): void
  (e: 'clear'): void
  (e: 'export'): void
  (e: 'copy-conversation'): void
  (e: 'new-chat'): void
  (e: 'open-session', id: string): void
  (e: 'delete-session', id: string): void
  (e: 'rename-session', id: string, title: string): void
}>()

const showClearConfirm = ref(false)
const showDeleteConfirm = ref(false)
const pendingDeleteId = ref<string | null>(null)
const renamingId = ref<string | null>(null)
const renameDraft = ref('')
const isNarrow = ref(false)
const copied = ref(false)
let media: MediaQueryList | null = null
let copiedTimer: ReturnType<typeof setTimeout> | null = null

function onMediaChange() {
  isNarrow.value = Boolean(media?.matches)
}

const chatTemplate = computed(() =>
  props.templates.find((t) => t.id === 'chat'),
)
const contentTemplates = computed(() =>
  props.templates.filter((t) => t.id !== 'chat'),
)

const recentSessions = computed(() =>
  (props.sessions || [])
    .slice()
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)),
)

function formatSessionTime(ts: number) {
  if (!ts) return ''
  const d = new Date(ts)
  const now = new Date()
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

function selectMode(mode: ContentMode) {
  emit('update:mode', mode)
  emit('update:open', false)
}

function onNewChat() {
  emit('new-chat')
  emit('update:open', false)
}

function onOpenSession(id: string) {
  emit('open-session', id)
  emit('update:open', false)
}

function sessionTitle(sess: ChatSession) {
  return sess.title || 'Untitled chat'
}

function onRequestDelete(sess: ChatSession) {
  pendingDeleteId.value = sess.id
  showDeleteConfirm.value = true
}

function beginRename(sess: ChatSession) {
  renamingId.value = sess.id
  renameDraft.value = sess.title || ''
}

function onRenameInputRef(el: unknown) {
  if (!(el instanceof HTMLInputElement)) return
  el.focus()
  el.select()
}

function cancelRename() {
  renamingId.value = null
}

function commitRename(sess: ChatSession) {
  if (renamingId.value !== sess.id) return
  const next = renameDraft.value.trim()
  renamingId.value = null
  if (!next) return
  emit('rename-session', sess.id, next)
}

function onRenameKeydown(e: KeyboardEvent, sess: ChatSession) {
  e.stopPropagation()
  if (e.key === 'Enter') {
    e.preventDefault()
    commitRename(sess)
  } else if (e.key === 'Escape') {
    e.preventDefault()
    cancelRename()
  }
}

function onRenameBlur(sess: ChatSession) {
  if (renamingId.value !== sess.id) return
  const next = renameDraft.value.trim()
  if (!next) {
    cancelRename()
    return
  }
  commitRename(sess)
}

function confirmDelete() {
  const id = pendingDeleteId.value
  pendingDeleteId.value = null
  if (id) emit('delete-session', id)
}

function onCopyConversation() {
  if (!props.canExport) return
  const modeLabel = props.templates.find((t) => t.id === props.mode)?.name
  let md = messagesToMarkdown(props.messages || [], {
    title: 'AI Content Assistant',
    modeLabel,
  })
  const sharePath = sessionSharePath(
    props.currentSessionId,
    undefined,
    props.mode,
  )
  if (sharePath) {
    md = `${md.replace(/\s+$/, '')}\n\n${sharePath}\n`
  }
  void copyToClipboard(md)
  emit('copy-conversation')
  copied.value = true
  if (copiedTimer) window.clearTimeout(copiedTimer)
  copiedTimer = window.setTimeout(() => {
    copied.value = false
    copiedTimer = null
  }, 1600)
}

function onClear() {
  showClearConfirm.value = true
}

function confirmClear() {
  emit('clear')
  emit('update:open', false)
}

function onKeydown(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  if (renamingId.value) {
    cancelRename()
    return
  }
  if (props.open) emit('update:open', false)
}

watch(
  () => props.open,
  (open) => {
    if (open) {
      document.body.style.overflow = 'hidden'
      window.addEventListener('keydown', onKeydown)
    } else {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKeydown)
    }
  },
)

onMounted(() => {
  media = window.matchMedia('(max-width: 767px)')
  onMediaChange()
  media.addEventListener('change', onMediaChange)
})

onUnmounted(() => {
  document.body.style.overflow = ''
  window.removeEventListener('keydown', onKeydown)
  media?.removeEventListener('change', onMediaChange)
  if (copiedTimer) window.clearTimeout(copiedTimer)
})
</script>

<template>
  <!-- Mobile backdrop -->
  <Transition
    enter-active-class="transition-opacity duration-200"
    leave-active-class="transition-opacity duration-200"
    enter-from-class="opacity-0"
    leave-to-class="opacity-0"
  >
    <div
      v-if="open"
      class="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm md:hidden"
      aria-hidden="true"
      @click="emit('update:open', false)"
    />
  </Transition>

  <aside
    class="fixed inset-y-0 left-0 z-50 flex h-dvh max-h-dvh w-[min(18rem,88vw)] flex-col overflow-hidden border-r border-line bg-surface-elevated transition-transform duration-250 ease-out md:static md:z-auto md:h-full md:max-h-full md:w-72 md:translate-x-0"
    :class="open ? 'translate-x-0 shadow-glow' : '-translate-x-full md:translate-x-0'"
    role="navigation"
    aria-label="Workspace"
    :inert="isNarrow && !open ? true : undefined"
  >
    <!-- Logo -->
    <div class="flex items-center justify-between border-b border-line p-4">
      <div class="flex items-center gap-2.5">
        <div
          class="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-bold text-white shadow-md"
        >
          AI
        </div>
        <div>
          <div class="text-sm font-semibold text-ink">Content Assistant</div>
          <div class="text-[11px] text-ink-muted">Portfolio Demo</div>
        </div>
      </div>
      <button
        type="button"
        class="btn-ghost p-2 md:hidden"
        aria-label="Close menu"
        @click="emit('update:open', false)"
      >
        <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="M6 18L18 6M6 6l12 12"
          />
        </svg>
      </button>
    </div>

    <!-- Modes -->
    <div class="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-y-contain p-3">
      <div>
        <div class="section-label">Conversation</div>
        <button
          type="button"
          class="nav-item mb-1"
          :class="!currentSessionId ? 'nav-item-active' : ''"
          :aria-current="!currentSessionId ? 'page' : undefined"
          @click="onNewChat"
        >
          <span aria-hidden="true">+</span>
          <span>New chat</span>
        </button>
        <button
          type="button"
          class="nav-item"
          :class="mode === 'chat' ? 'nav-item-active' : ''"
          :aria-current="mode === 'chat' ? 'page' : undefined"
          @click="selectMode('chat')"
        >
          <span>{{ chatTemplate?.icon || '*' }}</span>
          <span>Free Chat</span>
        </button>
      </div>

      <div v-if="recentSessions.length">
        <div class="section-label">Recent chats</div>
        <div class="space-y-0.5">
          <div
            v-for="sess in recentSessions"
            :key="sess.id"
            class="nav-item py-2"
            :class="currentSessionId === sess.id ? 'nav-item-active' : ''"
          >
            <input
              v-if="renamingId === sess.id"
              :ref="onRenameInputRef"
              v-model="renameDraft"
              class="input-field min-w-0 flex-1 py-1"
              :aria-label="`Title for ${sessionTitle(sess)}`"
              @click.stop
              @keydown="onRenameKeydown($event, sess)"
              @blur="onRenameBlur(sess)"
            />
            <button
              v-else
              type="button"
              class="min-w-0 flex-1 text-left"
              :aria-current="currentSessionId === sess.id ? 'page' : undefined"
              @click="onOpenSession(sess.id)"
              @dblclick.stop.prevent="beginRename(sess)"
            >
              <div class="truncate">{{ sess.title || 'Untitled chat' }}</div>
              <div class="truncate text-[11px] text-ink-muted">
                {{ formatSessionTime(sess.updatedAt || sess.createdAt) }}
              </div>
            </button>
            <button
              type="button"
              class="btn-ghost shrink-0 p-1.5"
              :aria-label="`Rename ${sessionTitle(sess)}`"
              @click.stop="beginRename(sess)"
            >
              <svg
                class="h-4 w-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                />
              </svg>
            </button>
            <button
              type="button"
              class="btn-ghost shrink-0 p-1.5"
              :aria-label="`Delete ${sessionTitle(sess)}`"
              @click.stop="onRequestDelete(sess)"
            >
              <svg
                class="h-4 w-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        </div>
      </div>

      <div>
        <div class="section-label">Content Studio</div>
        <div class="space-y-0.5">
          <button
            v-for="t in contentTemplates"
            :key="t.id"
            type="button"
            class="nav-item"
            :class="mode === t.id ? 'nav-item-active' : ''"
            :aria-current="mode === t.id ? 'page' : undefined"
            @click="selectMode(t.id)"
          >
            <span class="shrink-0">{{ t.icon }}</span>
            <div class="min-w-0">
              <div class="truncate">{{ t.name }}</div>
              <div
                v-if="mode === t.id"
                class="truncate text-[11px] opacity-70"
              >
                {{ t.description }}
              </div>
            </div>
          </button>
        </div>
      </div>
    </div>

    <!-- Footer -->
    <div class="space-y-2 border-t border-line p-3">
      <button
        type="button"
        class="nav-item"
        :aria-label="`Change provider. Current: ${providerName}, ${modelName}`"
        @click="
          emit('open-settings');
          emit('update:open', false)
        "
      >
        <span class="text-ink-muted" aria-hidden="true">*</span>
        <div class="min-w-0 text-left">
          <div class="truncate font-medium text-ink">{{ providerName }}</div>
          <div class="truncate text-[11px] text-ink-muted">{{ modelName }}</div>
        </div>
      </button>

      <button
        type="button"
        class="btn-ghost w-full justify-start"
        :disabled="!canExport"
        :class="!canExport ? 'opacity-40' : ''"
        @click="onCopyConversation"
      >
        {{ copied ? 'Copied' : 'Copy conversation' }}
      </button>

      <button
        type="button"
        class="btn-ghost w-full justify-start"
        :disabled="!canExport"
        :class="!canExport ? 'opacity-40' : ''"
        @click="
          emit('export');
          emit('update:open', false)
        "
      >
        Export as Markdown
      </button>

      <button type="button" class="btn-danger-ghost w-full justify-start" @click="onClear">
        Clear conversation
      </button>
    </div>
  </aside>

  <ConfirmDialog
    v-model:open="showClearConfirm"
    title="Clear conversation?"
    message="This removes all messages in the current chat. This cannot be undone."
    confirm-label="Clear conversation"
    cancel-label="Keep messages"
    danger
    @confirm="confirmClear"
  />

  <ConfirmDialog
    v-model:open="showDeleteConfirm"
    title="Delete this chat?"
    message="This cannot be undone."
    confirm-label="Delete"
    cancel-label="Cancel"
    danger
    @confirm="confirmDelete"
  />
</template>
