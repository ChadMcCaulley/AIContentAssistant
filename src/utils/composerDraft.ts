const DRAFT_PREFIX = 'aca:draft:'

export function composerDraftStorageId(
  sessionId: string | null | undefined,
): string {
  return sessionId || 'new'
}

export function composerDraftKey(
  sessionId: string | null | undefined,
): string {
  return DRAFT_PREFIX + composerDraftStorageId(sessionId)
}

export function readComposerDraft(
  sessionId: string | null | undefined,
): string {
  try {
    return localStorage.getItem(composerDraftKey(sessionId)) || ''
  } catch {
    return ''
  }
}

export function writeComposerDraft(
  sessionId: string | null | undefined,
  text: string,
): void {
  try {
    const key = composerDraftKey(sessionId)
    if (text) localStorage.setItem(key, text)
    else localStorage.removeItem(key)
  } catch {
    /* ignore quota / private mode */
  }
}
