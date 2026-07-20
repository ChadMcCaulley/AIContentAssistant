/** Quick probe: is a local Ollama server reachable? */
export async function probeOllama(
  baseURL = 'http://localhost:11434',
  timeoutMs = 1200,
): Promise<{ ok: boolean; models: string[] }> {
  const controller = new AbortController()
  const t = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(`${baseURL.replace(/\/$/, '')}/api/tags`, {
      signal: controller.signal,
    })
    if (!res.ok) return { ok: false, models: [] }
    const data = (await res.json()) as {
      models?: Array<{ name?: string }>
    }
    const models = (data.models || [])
      .map((m) => m.name || '')
      .filter(Boolean)
    return { ok: true, models }
  } catch {
    return { ok: false, models: [] }
  } finally {
    window.clearTimeout(t)
  }
}
