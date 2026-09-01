/**
 * Optional shared demo credentials (build-time via Vite env).
 *
 * Set in `.env.local` (gitignored via `*.local`):
 *   VITE_DEMO_API_KEY=gsk_...
 *   VITE_DEMO_PROVIDER=groq
 *   VITE_DEMO_MODEL=llama-3.1-8b-instant
 *
 * Visitors are encouraged to replace this with their own free key.
 * Never commit real keys -- use env only.
 */

export const DEMO_API_KEY = (import.meta.env.VITE_DEMO_API_KEY as string | undefined)?.trim() || ''
export const DEMO_PROVIDER_ID =
  (import.meta.env.VITE_DEMO_PROVIDER as string | undefined)?.trim() || 'groq'
export const DEMO_MODEL =
  (import.meta.env.VITE_DEMO_MODEL as string | undefined)?.trim() ||
  'llama-3.1-8b-instant'
export const DEMO_BASE_URL =
  (import.meta.env.VITE_DEMO_BASE_URL as string | undefined)?.trim() || ''

export const hasDemoKey = Boolean(DEMO_API_KEY)

export const DEMO_NOTICE =
  'A shared demo key is active so you can try the app immediately. Free tiers are limited -- add your own free Groq key in Settings for better reliability and rate limits.'
