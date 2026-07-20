# AI Content Assistant

A browser-only portfolio demo: chat and generate content (blog, LinkedIn, X threads, product copy, email, outlines) using **OpenAI-compatible** LLM APIs.

**Stack:** Vue 3 · TypeScript · Vite · Tailwind CSS · Marked + DOMPurify

There is **no backend**. API keys stay in `localStorage` and the browser calls the provider directly.

---

## Quick start (development)

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

### Make AI chat actually work

**An API key is required** for cloud providers (Groq, OpenRouter, OpenAI). Without one, the composer blocks send and Settings explains what to do.

| Option | What you need | Notes |
|--------|----------------|--------|
| **Shared demo key (optional)** | `VITE_DEMO_API_KEY` in `.env.local` | Lets visitors try immediately; they are prompted to swap in their own free key |
| **Groq (recommended)** | Free key from [console.groq.com/keys](https://console.groq.com/keys) | Fast, CORS-friendly |
| **OpenRouter** | [openrouter.ai/keys](https://openrouter.ai/keys) | Prefer free models |
| **OpenAI** | Platform key | CORS may block browser calls |
| **Local (Ollama / LM Studio)** | App + model | Key optional |

**Enable a demo key (you as the host):**

```bash
cp .env.example .env.local
# edit .env.local — set VITE_DEMO_API_KEY=gsk_...
npm run dev
```

Use a **low-limit free key** you are willing to share for demos. Rotate it if abused. Prefer visitors using their own keys long-term.

**In the UI (visitors):**

1. If a demo key is configured, chat works immediately — banner encourages replacing it  
2. Otherwise: **Settings** → pick Groq → paste free key → **Save & connect**  
3. Optional: attach images/text files from the paperclip control  

**You do not need** a backend or database for chat.

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Dev server with HMR |
| `npm run build` | Typecheck (`vue-tsc`) + production bundle |
| `npm run preview` | Serve the production build locally |

---

## Deploy (portfolio live URL)

This is a **static SPA**. Any host that serves `dist/` works. Put the live link in your resume / README once deployed.

### Vercel

```bash
npm i -g vercel   # once
npm run build
vercel --prod
```

Or import the GitHub repo in the Vercel dashboard — framework preset **Vite**, output `dist`.

### Netlify

```bash
npm run build
# drag-and-drop the dist/ folder at app.netlify.com/drop
```

Or `netlify.toml`:

```toml
[build]
  command = "npm run build"
  publish = "dist"
```

### GitHub Pages

1. Set Vite base if the site is under a subpath, e.g. in `vite.config.ts`:  
   `base: '/ai-content-assistant/'`
2. Build and publish `dist/` with [peaceiris/actions-gh-pages](https://github.com/peaceiris/actions-gh-pages) or the Pages “GitHub Actions” flow.

### After deploy

1. Open the live URL and connect a free Groq key in Settings (visitors use **their** keys — nothing secret is baked into the build).
2. Add the URL to this README under a **Live demo** heading for recruiters.

If a provider blocks browser CORS in production, keep Groq/OpenRouter (CORS-friendly) or add a tiny proxy later.

---

## Demo features

| Feature | Where |
|---------|--------|
| Export conversation as `.md` | Sidebar → **Export as Markdown** |
| Share reply (copy / X / LinkedIn) | Hover assistant message → **Share** |
| Attach images / text files | Paperclip, paste, or drag-and-drop on composer |
| Demo API key + “use your own” | `.env.local` + Settings / banner |
| Offline sample gallery | Empty state cards |
| Rate-limit recovery | On 429 → **Switch to lighter model** |
| First-success confetti + toast | First completed reply (once per browser) |
| Voice input | Mic on the composer (Chrome / Edge; needs mic permission) |

---

## Connect your own AI agent

“Agent” here can mean **(A)** which model/API answers, or **(B)** which content persona (system prompt) you chat with.

### A) Runtime — any OpenAI-compatible endpoint (no code)

In **Settings → Custom OpenAI-compatible**:

1. Use a **quick setup** button, or enter:
   - **Base URL** ending in `/v1` (e.g. `http://localhost:11434/v1`)
   - **Model** id (e.g. `llama3.2`)
   - **API key** only if the server requires it
2. Save and chat.

Presets included:

- **Ollama** — `http://localhost:11434/v1`  
  - Install [Ollama](https://ollama.com), run `ollama pull llama3.2`, then `ollama serve`.  
  - If the browser fails with a network/CORS error, start Ollama with origins allowed, e.g.  
    `OLLAMA_ORIGINS=*` (Windows: set env var then restart Ollama).
- **LM Studio** — default local server URL (check LM Studio’s server panel for the exact host/port/model).
- **Your proxy** — point at a backend that forwards to OpenAI or another vendor (recommended for production).

The app calls:

```http
POST {baseURL}/chat/completions
Authorization: Bearer {apiKey}   # omitted if key is empty
Content-Type: application/json
```

Streaming SSE (`data: …`) is supported when the provider supports it.

### B) Development — new content persona (system prompt)

1. Add a mode id to `ContentMode` in `src/types/index.ts` if you need a new id.
2. Append a template in `src/data/templates.ts`:

```ts
{
  id: 'newsletter', // must match ContentMode
  name: 'Newsletter',
  description: 'Weekly email for product users',
  icon: '📰',
  systemPrompt: `You are …`,
  placeholder: 'Topic and audience…',
  exampleTopic: 'Launch week recap for beta users',
}
```

3. Rebuild / refresh — the persona appears under **Content Studio**.

### C) Development — new built-in cloud provider

1. Optionally extend `ProviderId` in `src/types/index.ts`.
2. Add a `ProviderConfig` to `PROVIDER_PRESETS` in `src/data/templates.ts` (`baseURL`, `models`, `docsUrl`, `requiresApiKey`, etc.).
3. If the provider needs special headers, set `headers` on the config (OpenRouter is already handled with Referer/Title).

---

## Theming

- Semantic CSS variables in `src/style.css` (`--surface`, `--ink`, `--brand`, …).
- Tailwind maps them as `bg-surface`, `text-ink`, `bg-brand`, `border-line`, etc.
- One-click **light ↔ dark** toggle in the header (`useTheme` + `localStorage` key `aca:theme`). First visit follows the OS preference, then remembers your choice.

To rebrand colors, edit the `:root` / `.dark` tokens in `src/style.css`.

---

## Project layout

```
src/
  components/     # UI (Sidebar, chat, settings, gallery)
  composables/    # useConversation, useLLM, useTheme, useSpeech
  data/           # templates, starters, offline samples
  types/          # Shared TypeScript types
  utils/          # clipboard, export/share, confetti, model fallbacks
```

---

## Security notes (demo)

- API keys are stored in **browser `localStorage`**. Anyone with access to the machine can read them.
- Fine for a **portfolio demo** with free-tier keys; do **not** use production secrets this way.
- For real products, put keys on a server and never expose them to the client.

---

## Troubleshooting

| Symptom | Likely cause |
|---------|----------------|
| “Please add your API key…” | Settings not saved, or provider requires a key |
| Network / CORS error | Local server not running, wrong URL, or CORS (Ollama `OLLAMA_ORIGINS`) |
| 401 | Bad key |
| 404 | Wrong base URL (missing `/v1`) or model id |
| 429 | Free-tier rate limit — use the **Switch to lighter model** button or wait |
| Build fails on `vue-tsc` | Ensure deps installed; `@vue/tsconfig` + TypeScript ≥ 5.8 |

---

## License

Private / portfolio demo — adjust as you like for your own use.
