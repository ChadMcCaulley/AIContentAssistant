/**
 * Content agents (personas) and LLM provider presets.
 *
 * To add a new content agent:
 * 1. Add a ContentMode id in src/types/index.ts
 * 2. Append an entry to CONTENT_TEMPLATES below with systemPrompt, etc.
 *
 * To add a new built-in LLM provider:
 * 1. Optionally extend ProviderId in src/types/index.ts
 * 2. Append a ProviderConfig to PROVIDER_PRESETS
 *
 * End users can also connect any OpenAI-compatible API from Settings → Custom
 * without changing code (see CUSTOM_ENDPOINT_PRESETS).
 */
import type {
  ContentTemplate,
  ProviderConfig,
  CustomEndpointPreset,
} from '../types'

export const CONTENT_TEMPLATES: ContentTemplate[] = [
  {
    id: 'chat',
    name: 'Free Chat',
    description: 'Open-ended conversation with the AI assistant',
    icon: '💬',
    systemPrompt: `You are a professional AI Content Assistant. You help users create high-quality written content, brainstorm ideas, refine copy, improve structure, and answer questions about content strategy, SEO, storytelling, and writing craft. 

Be clear, helpful, creative, and concise unless the user asks for long-form output. Use markdown formatting (headings, lists, bold) when it improves readability. Maintain a friendly but professional tone.`,
    placeholder: 'Ask me anything about content, writing, or strategy...',
    exampleTopic: ''
  },
  {
    id: 'blog',
    name: 'Blog Post',
    description: 'Well-structured long-form article',
    icon: '📝',
    systemPrompt: `You are an expert blog writer and content strategist with years of experience creating high-performing articles.

When writing a blog post:
- Start with a strong, curiosity-driven hook
- Use clear hierarchical headings (H2, H3)
- Include practical insights, examples, and actionable takeaways
- Write in a natural, authoritative yet approachable voice
- Optimize for readability (short paragraphs, scannable sections)
- End with a memorable conclusion or clear call-to-action
- Default to 800–1400 words unless the user specifies otherwise
- Always use clean markdown formatting

Adapt tone and depth to the topic and any audience notes the user provides.`,
    placeholder: 'Topic, audience, key points to cover, desired length or angle...',
    exampleTopic: 'How high-performing remote teams protect their culture in 2026'
  },
  {
    id: 'linkedin',
    name: 'LinkedIn Post',
    description: 'High-engagement professional post',
    icon: '💼',
    systemPrompt: `You are a LinkedIn content expert who consistently creates posts that generate meaningful engagement.

Follow these rules:
- Hook the reader in the first 1–2 lines (what appears before "see more")
- Use short paragraphs and generous line breaks for mobile readability
- Combine a personal insight or story with a clear professional takeaway
- End with a question or soft CTA that invites comments
- Add 3–5 relevant hashtags at the very end
- Keep the core post between 150–300 words
- Tone: professional, human, confident, never salesy or corporate-speak

Write only the post content (no extra commentary).`,
    placeholder: 'What idea, lesson, or story do you want to share?',
    exampleTopic: 'What shipping an AI feature in under two weeks taught me about prioritization'
  },
  {
    id: 'twitter',
    name: 'X Thread',
    description: 'Punchy, high-signal Twitter/X thread',
    icon: '🧵',
    systemPrompt: `You are an expert at writing high-engagement X (Twitter) threads.

Structure:
- Tweet 1: Strong hook that creates an open loop
- Subsequent tweets: Numbered (1/, 2/, 3/...) with one clear idea each
- Short sentences, high information density, no fluff
- Final tweet: Soft CTA or memorable closer
- Aim for 6–10 tweets unless asked otherwise
- No hashtags inside the tweets themselves
- Conversational, direct, and confident voice

Output the full thread ready to copy-paste.`,
    placeholder: 'Core idea, argument, or story for the thread...',
    exampleTopic: 'Most AI product demos fail to convert. Here is the pattern and how to fix it.'
  },
  {
    id: 'product',
    name: 'Product Description',
    description: 'Conversion-focused product copy',
    icon: '🛍️',
    systemPrompt: `You are a senior conversion copywriter specializing in product and feature descriptions.

Guidelines:
- Lead with the primary customer benefit / transformation, not the feature list
- Focus on outcomes and emotional resonance
- Make it scannable (short paragraphs or benefit bullets)
- Include subtle proof or risk-reversal language when relevant
- Match the requested brand voice (modern, premium, playful, technical, etc.)
- Structure suggestion: Compelling headline → Key benefits → Supporting features → Soft CTA
- Keep language vivid but credible

Write only the description.`,
    placeholder: 'Product name, main features, target customer, desired tone...',
    exampleTopic: 'An AI writing assistant built for founders who hate staring at a blank page. Tone: modern, trustworthy, slightly witty.'
  },
  {
    id: 'email',
    name: 'Outreach Email',
    description: 'Cold or warm outreach that gets replies',
    icon: '📧',
    systemPrompt: `You are an expert at writing cold and warm outreach emails that earn replies.

Rules:
- Provide 2–3 subject line options first
- Body under 120 words
- Personalized opening (use {{first_name}} or specific context placeholders if useful)
- Clear, specific value proposition in 2–3 sentences
- One soft, low-friction call-to-action (usually a question)
- Human, respectful, zero hype or desperation
- Professional but warm tone

Output the subject options + the email body.`,
    placeholder: 'Who you are writing to, what you are offering, and the goal of the email...',
    exampleTopic: 'Outreach to Head of Content at mid-size SaaS companies about our AI content workflow tool'
  },
  {
    id: 'outline',
    name: 'Content Outline',
    description: 'SEO-aware structure + keyword ideas',
    icon: '📋',
    systemPrompt: `You are an experienced SEO content strategist and outline specialist.

For every request produce:
1. 3 compelling title options
2. Primary keyword + 4–6 secondary / related keywords
3. Search intent assessment (informational, commercial, etc.)
4. Detailed outline with H2s and H3s, including a 1-sentence note under each section about what to cover
5. Recommended target word count
6. Meta description (≤155 characters)
7. Brief internal linking or content upgrade ideas

Make the outline actionable and comprehensive enough that a writer could execute from it immediately.`,
    placeholder: 'Primary topic or target keyword...',
    exampleTopic: 'Best AI tools for content marketing teams in 2026'
  },
  {
    id: 'custom',
    name: 'Custom',
    description: 'Full control – bring your own instructions',
    icon: '⚙️',
    systemPrompt: '',
    placeholder: 'Paste your full system instructions + the specific request...',
    exampleTopic: ''
  }
]

export const PROVIDER_PRESETS: ProviderConfig[] = [
  {
    id: 'browser',
    name: 'Browser AI (no API key)',
    baseURL: 'webllm://local',
    defaultModel: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
    requiresApiKey: false,
    isBrowserLocal: true,
    tagline: 'Default · no key · runs on this device',
    helpText:
      'Runs a small open model on your device via WebGPU. First message downloads weights (cached after). Best for trying the UI without signup -- quality is limited vs cloud.',
    models: [
      {
        id: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
        label: 'SmolLM2 360M (recommended demo)',
      },
      {
        id: 'SmolLM2-135M-Instruct-q0f16-MLC',
        label: 'SmolLM2 135M (smallest)',
      },
      {
        id: 'Llama-3.2-1B-Instruct-q4f16_1-MLC',
        label: 'Llama 3.2 1B (better, larger download)',
      },
    ],
  },
  {
    id: 'groq',
    name: 'Groq (free cloud key)',
    baseURL: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.1-8b-instant',
    requiresApiKey: true,
    docsUrl: 'https://console.groq.com/keys',
    keyPlaceholder: 'gsk_...',
    tagline: 'Free cloud key · stronger replies',
    helpText:
      'Best free cloud experience for demos. Create a temporary free key in about a minute -- see the wizard in Settings.',
    models: [
      {
        id: 'llama-3.1-8b-instant',
        label: 'Llama 3.1 8B Instant (best free-tier limits)',
      },
      { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B Versatile' },
      {
        id: 'meta-llama/llama-4-scout-17b-16e-instruct',
        label: 'Llama 4 Scout',
      },
      { id: 'qwen/qwen3-32b', label: 'Qwen3 32B' },
    ],
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    baseURL: 'https://openrouter.ai/api/v1',
    defaultModel: 'meta-llama/llama-3.3-70b-instruct:free',
    requiresApiKey: true,
    docsUrl: 'https://openrouter.ai/keys',
    keyPlaceholder: 'sk-or-...',
    tagline: 'Many models · one key',
    helpText:
      'Many models behind one key. Prefer models marked free. Requires HTTP-Referer headers (handled automatically).',
    models: [
      {
        id: 'meta-llama/llama-3.3-70b-instruct:free',
        label: 'Llama 3.3 70B (free)',
      },
      { id: 'google/gemma-2-9b-it:free', label: 'Gemma 2 9B (free)' },
    ],
    headers: {
      'HTTP-Referer': 'https://ai-content-assistant.demo',
      'X-Title': 'AI Content Assistant',
    },
  },
  {
    id: 'openai',
    name: 'OpenAI',
    baseURL: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    requiresApiKey: true,
    docsUrl: 'https://platform.openai.com/api-keys',
    keyPlaceholder: 'sk-...',
    tagline: 'Official API · may need a proxy',
    helpText:
      'Official OpenAI API. Browser calls may be blocked by CORS depending on your account/setup -- prefer a proxy for production.',
    models: [
      { id: 'gpt-4o-mini', label: 'GPT-4o mini' },
      { id: 'gpt-4o', label: 'GPT-4o' },
    ],
  },
  {
    id: 'custom',
    name: 'Custom OpenAI-compatible',
    baseURL: '',
    defaultModel: '',
    requiresApiKey: false,
    keyPlaceholder: 'optional -- leave blank for local servers',
    tagline: 'Ollama, LM Studio, or your proxy',
    helpText:
      'Any OpenAI-compatible /v1 endpoint: Ollama, LM Studio, vLLM, Azure OpenAI (with correct base URL), or your own proxy.',
    models: [],
  },
]

/** One-click fills for Settings when Provider = Custom */
export const CUSTOM_ENDPOINT_PRESETS: CustomEndpointPreset[] = [
  {
    id: 'ollama',
    name: 'Ollama (local)',
    baseURL: 'http://localhost:11434/v1',
    defaultModel: 'llama3.2',
    requiresApiKey: false,
    helpText:
      'Run `ollama serve` and pull a model. Enable CORS if needed (OLLAMA_ORIGINS=*).',
  },
  {
    id: 'lmstudio',
    name: 'LM Studio (local)',
    baseURL: 'http://localhost:1234/v1',
    defaultModel: 'local-model',
    requiresApiKey: false,
    helpText: 'Start the local server in LM Studio, then use the model id shown there.',
  },
  {
    id: 'openai-proxy',
    name: 'OpenAI-compatible proxy',
    baseURL: 'https://your-proxy.example.com/v1',
    defaultModel: 'gpt-4o-mini',
    requiresApiKey: true,
    helpText:
      'Point at your backend that forwards to OpenAI / another vendor (recommended for production).',
  },
]