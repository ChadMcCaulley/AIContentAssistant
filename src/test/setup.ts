import { enableAutoUnmount } from '@vue/test-utils'
import { afterEach, beforeEach, vi } from 'vitest'

enableAutoUnmount(afterEach)

function stubMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  try {
    const path = window.location.pathname || '/'
    window.history.replaceState(null, '', path)
  } catch {
    /* jsdom location */
  }
  document.documentElement.classList.remove('dark')
  delete document.documentElement.dataset.theme
  document.body.replaceChildren()
  document.body.style.overflow = ''
  stubMatchMedia()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

stubMatchMedia()

if (!HTMLElement.prototype.scrollTo) {
  HTMLElement.prototype.scrollTo = function scrollTo() {
    /* jsdom stub */
  }
}

if (!URL.createObjectURL) {
  URL.createObjectURL = () => 'blob:test'
}
if (!URL.revokeObjectURL) {
  URL.revokeObjectURL = () => {}
}

if (!navigator.clipboard) {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: vi.fn().mockResolvedValue(undefined),
    },
  })
}
