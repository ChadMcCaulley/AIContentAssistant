/** Canonical query param for the open chat session. Also reads `session`. */
export const SESSION_QUERY_PARAM = 's'

/** Canonical query param for the content template / mode. */
export const MODE_QUERY_PARAM = 'mode'

/** Canonical query param for Settings modal open / provider focus. */
export const SETTINGS_QUERY_PARAM = 'settings'

/** Written when Settings is open with no provider focus. */
export const SETTINGS_OPEN_VALUE = '1'

/** Default mode is omitted from the URL so the bare path is a new chat. */
export const DEFAULT_CONTENT_MODE = 'chat'

const SESSION_QUERY_ALIASES = ['s', 'session'] as const

function locationSearch(search?: string): string {
  if (typeof search === 'string') return search
  if (typeof window === 'undefined') return ''
  return window.location.search || ''
}

function parseSearchParams(search?: string): URLSearchParams {
  const rawSearch = locationSearch(search)
  return new URLSearchParams(
    rawSearch.startsWith('?') ? rawSearch.slice(1) : rawSearch,
  )
}

/** Return the session id from `?s=` or `?session=`, or null if absent/blank. */
export function readSessionIdFromLocation(search?: string): string | null {
  const params = parseSearchParams(search)
  for (const key of SESSION_QUERY_ALIASES) {
    const raw = params.get(key)
    if (raw == null) continue
    const id = raw.trim()
    if (id) return id
  }
  return null
}

/** Return `?mode=` (trimmed), or null if absent/blank. Does not validate ids. */
export function readModeFromLocation(search?: string): string | null {
  const raw = parseSearchParams(search).get(MODE_QUERY_PARAM)
  if (raw == null) return null
  const id = raw.trim()
  return id || null
}

function replaceLocation(url: URL): void {
  const next = url.pathname + url.search + url.hash
  const current =
    window.location.pathname + window.location.search + window.location.hash
  if (next === current) return
  window.history.replaceState(window.history.state, '', next)
}

/**
 * Sync the open session to the URL with history.replaceState.
 * Writes `?s=<id>` when set; strips `s` and `session` when null (new chat).
 * Leaves `mode` and other params alone.
 */
export function writeSessionIdToLocation(id: string | null | undefined): void {
  if (typeof window === 'undefined') return
  try {
    const url = new URL(window.location.href)
    for (const key of SESSION_QUERY_ALIASES) {
      url.searchParams.delete(key)
    }
    const nextId = typeof id === 'string' ? id.trim() : ''
    if (nextId) url.searchParams.set(SESSION_QUERY_PARAM, nextId)
    replaceLocation(url)
  } catch {
    /* ignore invalid location */
  }
}

/**
 * Sync the content mode to the URL with history.replaceState.
 * Writes `?mode=<id>` when set to a non-default mode; omits `mode` for `chat`.
 * Leaves `s` / `session` and other params alone.
 */
export function writeModeToLocation(mode: string | null | undefined): void {
  if (typeof window === 'undefined') return
  try {
    const url = new URL(window.location.href)
    const nextMode = typeof mode === 'string' ? mode.trim() : ''
    if (!nextMode || nextMode === DEFAULT_CONTENT_MODE) {
      url.searchParams.delete(MODE_QUERY_PARAM)
    } else {
      url.searchParams.set(MODE_QUERY_PARAM, nextMode)
    }
    replaceLocation(url)
  } catch {
    /* ignore invalid location */
  }
}

function sharePathname(pathname?: string): string {
  let path = '/'
  if (typeof pathname === 'string' && pathname.trim()) {
    path = pathname.trim()
  } else if (
    typeof window !== 'undefined' &&
    window.location &&
    window.location.pathname
  ) {
    path = window.location.pathname
  }
  if (!path.startsWith('/')) path = `/${path}`
  return path
}

/**
 * Path-only reopen/share link.
 * `/?s=<id>` when a session id is set; append `&mode=<id>` when mode is not chat.
 * New chat with a non-chat mode: `/?mode=blog`. Null when there is nothing to share.
 */
export function sessionSharePath(
  id: string | null | undefined,
  pathname?: string,
  mode?: string | null,
): string | null {
  const nextId = typeof id === 'string' ? id.trim() : ''
  const nextMode = typeof mode === 'string' ? mode.trim() : ''
  const includeMode = Boolean(nextMode) && nextMode !== DEFAULT_CONTENT_MODE
  if (!nextId && !includeMode) return null
  const path = sharePathname(pathname)
  const parts: string[] = []
  if (nextId) {
    parts.push(`${SESSION_QUERY_PARAM}=${encodeURIComponent(nextId)}`)
  }
  if (includeMode) {
    parts.push(`${MODE_QUERY_PARAM}=${encodeURIComponent(nextMode)}`)
  }
  return `${path}?${parts.join('&')}`
}

export type SettingsLocationState = {
  open: boolean
  focusProviderId?: string
}

function isSettingsOpenToken(value: string): boolean {
  const v = value.toLowerCase()
  return v === SETTINGS_OPEN_VALUE || v === 'true'
}

function looksLikeProviderToken(value: string): boolean {
  return /^[a-z][a-z0-9_-]*$/i.test(value)
}

/**
 * Read Settings open/focus from `?settings=`.
 * Omit / blank / junk: closed. `1` or `true`: open, no focus.
 * Known preset id: open and focus that provider. Unknown id-like token:
 * open with no focus. Other junk stays closed.
 * Does not write; leaves `s` / `session` / `mode` alone.
 */
export function readSettingsFromLocation(
  search?: string,
  knownProviderIds?: readonly string[],
): SettingsLocationState {
  const raw = parseSearchParams(search).get(SETTINGS_QUERY_PARAM)
  if (raw == null) return { open: false }
  const value = raw.trim()
  if (!value) return { open: false }
  if (isSettingsOpenToken(value)) return { open: true }
  const known = knownProviderIds ?? []
  const canonical = known.find(
    (id) => id === value || id.toLowerCase() === value.toLowerCase(),
  )
  if (canonical) return { open: true, focusProviderId: canonical }
  if (looksLikeProviderToken(value)) return { open: true }
  return { open: false }
}

/**
 * Sync Settings open/focus to the URL with history.replaceState.
 * Closed: strip `settings`. Open with no focus: `settings=1`.
 * Open with a provider id: `settings=<id>`. Leaves `s` / `session` / `mode`
 * and other params alone.
 */
export function writeSettingsToLocation(
  open: boolean,
  focusProviderId?: string | null,
): void {
  if (typeof window === 'undefined') return
  try {
    const url = new URL(window.location.href)
    if (!open) {
      url.searchParams.delete(SETTINGS_QUERY_PARAM)
    } else {
      const focus =
        typeof focusProviderId === 'string' ? focusProviderId.trim() : ''
      url.searchParams.set(
        SETTINGS_QUERY_PARAM,
        focus || SETTINGS_OPEN_VALUE,
      )
    }
    replaceLocation(url)
  } catch {
    /* ignore invalid location */
  }
}
