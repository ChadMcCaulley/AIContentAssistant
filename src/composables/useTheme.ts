import { ref, onMounted } from 'vue'

export type ThemeMode = 'light' | 'dark'

const STORAGE_KEY = 'aca:theme'

function systemPrefersDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

/** Prefer stored light/dark; migrate legacy "system" to a concrete preference. */
function readStoredMode(): ThemeMode {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored === 'light' || stored === 'dark') return stored
  // "system", true/false, or missing → resolve once from OS
  if (stored === 'true') return 'dark'
  if (stored === 'false') return 'light'
  return systemPrefersDark() ? 'dark' : 'light'
}

export function useTheme() {
  const themeMode = ref<ThemeMode>('dark')
  const isDark = ref(true)

  function applyTheme() {
    isDark.value = themeMode.value === 'dark'
    document.documentElement.classList.toggle('dark', isDark.value)
    document.documentElement.dataset.theme = themeMode.value
    localStorage.setItem(STORAGE_KEY, themeMode.value)
  }

  function setTheme(mode: ThemeMode) {
    themeMode.value = mode
    applyTheme()
  }

  /** One click: light ↔ dark */
  function toggleTheme() {
    setTheme(isDark.value ? 'light' : 'dark')
  }

  onMounted(() => {
    themeMode.value = readStoredMode()
    applyTheme()
  })

  return {
    themeMode,
    isDark,
    setTheme,
    toggleTheme,
    applyTheme,
  }
}
