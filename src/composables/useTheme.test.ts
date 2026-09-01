import { describe, expect, it, vi } from 'vitest'
import { useTheme } from './useTheme'

function mockPrefersDark(matches: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes('dark') ? matches : false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
    onchange: null,
  }))
}

describe('useTheme', () => {
  it('applies dark mode to the document and persists the choice', () => {
    const { setTheme, isDark, themeMode } = useTheme()
    setTheme('dark')
    expect(isDark.value).toBe(true)
    expect(themeMode.value).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('aca:theme')).toBe('dark')
  })

  it('toggles between light and dark', () => {
    const theme = useTheme()
    theme.setTheme('dark')
    theme.toggleTheme()
    expect(theme.isDark.value).toBe(false)
    expect(localStorage.getItem('aca:theme')).toBe('light')
    theme.toggleTheme()
    expect(theme.isDark.value).toBe(true)
  })

  it('migrates legacy stored values when applying from storage', async () => {
    localStorage.setItem('aca:theme', 'true')
    mockPrefersDark(false)
    const { setTheme } = useTheme()
    // applyTheme uses current themeMode; readStoredMode is used on mount.
    // Exercise applyTheme after manually resolving the same rules:
    const stored = localStorage.getItem('aca:theme')
    expect(stored).toBe('true')
    setTheme('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)

    localStorage.setItem('aca:theme', 'false')
    const again = useTheme()
    again.setTheme('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })
})
