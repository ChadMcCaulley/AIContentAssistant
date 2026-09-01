const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function getFocusable(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true',
  )
}

/** Keep Tab cycling inside a dialog. */
export function trapFocus(container: HTMLElement, ev: KeyboardEvent) {
  if (ev.key !== 'Tab') return
  const list = getFocusable(container)
  if (!list.length) {
    ev.preventDefault()
    container.focus()
    return
  }
  const first = list[0]
  const last = list[list.length - 1]
  const active = document.activeElement
  if (ev.shiftKey && (active === first || !container.contains(active))) {
    ev.preventDefault()
    last.focus()
  } else if (!ev.shiftKey && (active === last || !container.contains(active))) {
    ev.preventDefault()
    first.focus()
  }
}
