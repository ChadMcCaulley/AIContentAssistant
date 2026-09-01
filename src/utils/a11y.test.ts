import { describe, expect, it, vi } from 'vitest'
import { getFocusable, trapFocus } from './a11y'

function tabEvent(shiftKey = false) {
  return {
    key: 'Tab',
    shiftKey,
    preventDefault: vi.fn(),
  } as unknown as KeyboardEvent
}

describe('getFocusable', () => {
  it('returns enabled, visible controls in DOM order', () => {
    const root = document.createElement('div')
    root.innerHTML = `
      <button>One</button>
      <button disabled>Nope</button>
      <a href="#x">Link</a>
      <input />
      <textarea aria-hidden="true"></textarea>
      <div tabindex="0">Focusable</div>
      <div tabindex="-1">Skip</div>
    `
    const ids = getFocusable(root).map((el) => el.tagName.toLowerCase() + (el.textContent || ''))
    expect(ids).toEqual(['buttonOne', 'aLink', 'input', 'divFocusable'])
  })
})

describe('trapFocus', () => {
  it('ignores non-Tab keys', () => {
    const root = document.createElement('div')
    const ev = { key: 'Escape', preventDefault: vi.fn() } as unknown as KeyboardEvent
    trapFocus(root, ev)
    expect(ev.preventDefault).not.toHaveBeenCalled()
  })

  it('focuses the container when nothing is focusable', () => {
    const root = document.createElement('div')
    root.tabIndex = -1
    const focus = vi.spyOn(root, 'focus')
    const ev = tabEvent()
    trapFocus(root, ev)
    expect(ev.preventDefault).toHaveBeenCalled()
    expect(focus).toHaveBeenCalled()
  })

  it('wraps Tab from last to first and Shift+Tab from first to last', () => {
    const root = document.createElement('div')
    const first = document.createElement('button')
    first.textContent = 'First'
    const last = document.createElement('button')
    last.textContent = 'Last'
    root.append(first, last)
    document.body.append(root)

    first.focus()
    const shift = tabEvent(true)
    trapFocus(root, shift)
    expect(shift.preventDefault).toHaveBeenCalled()
    expect(document.activeElement).toBe(last)

    last.focus()
    const forward = tabEvent(false)
    trapFocus(root, forward)
    expect(forward.preventDefault).toHaveBeenCalled()
    expect(document.activeElement).toBe(first)
  })
})
