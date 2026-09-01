import type { ContentMode } from '../types'

/** Quick-start chips shown on the empty chat surface per mode */
export const MODE_STARTERS: Record<ContentMode, { label: string; prompt: string }[]> = {
  chat: [
    {
      label: 'Hook ideas',
      prompt:
        'Give me 8 punchy opening hooks for a post about shipping AI features faster without sacrificing quality.',
    },
    {
      label: 'Rewrite clearer',
      prompt:
        'Rewrite this more clearly and confidently (I will paste the draft next). First, tell me what makes weak product copy fail.',
    },
    {
      label: 'Content plan',
      prompt:
        'Draft a 2-week content plan for a solo founder building an AI writing tool. Mix LinkedIn, blog, and X.',
    },
  ],
  blog: [
    {
      label: 'Use example topic',
      prompt: 'How high-performing remote teams protect their culture in 2026',
    },
    {
      label: 'SEO how-to',
      prompt:
        'Write a practical blog post: "How to evaluate AI writing tools for a content team" -- audience: marketing leads, ~1000 words.',
    },
  ],
  linkedin: [
    {
      label: 'Founder lesson',
      prompt:
        'What shipping an AI feature in under two weeks taught me about prioritization',
    },
    {
      label: 'Contrarian take',
      prompt:
        'Hot take for LinkedIn: most "AI content strategies" fail because teams automate noise. Make it human and discussion-worthy.',
    },
  ],
  twitter: [
    {
      label: 'Demo-to-convert',
      prompt:
        'Most AI product demos fail to convert. Here is the pattern and how to fix it.',
    },
    {
      label: 'Thread: habits',
      prompt:
        'Thread: 7 writing habits that make AI drafts actually usable (no fluff).',
    },
  ],
  product: [
    {
      label: 'SaaS description',
      prompt:
        'An AI writing assistant built for founders who hate staring at a blank page. Tone: modern, trustworthy, slightly witty.',
    },
  ],
  email: [
    {
      label: 'Cold outreach',
      prompt:
        'Outreach to Head of Content at mid-size SaaS companies about our AI content workflow tool',
    },
  ],
  outline: [
    {
      label: 'Keyword outline',
      prompt: 'Best AI tools for content marketing teams in 2026',
    },
  ],
  custom: [
    {
      label: 'Start custom',
      prompt:
        'You are a senior editor. Critique my draft for clarity, structure, and voice. Wait for my draft in the next message.',
    },
  ],
}
