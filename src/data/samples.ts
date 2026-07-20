import type { ContentMode } from '../types'

export interface SampleCard {
  mode: ContentMode
  title: string
  /** Short label under the mode icon */
  badge: string
  /** What the user would type */
  prompt: string
  /** Offline demo of quality — sells the product without an API key */
  outputSnippet: string
}

/** Mode-aware gallery shown on the empty state (works offline). */
export const SAMPLE_GALLERY: SampleCard[] = [
  {
    mode: 'linkedin',
    title: 'LinkedIn that gets comments',
    badge: 'LinkedIn',
    prompt: 'What shipping an AI feature in under two weeks taught me',
    outputSnippet: `We almost "polished" the demo to death.

Instead we shipped a ugly-but-working loop in 11 days:

1. One persona  
2. One happy path  
3. Real feedback from 5 users  

The feature wasn't perfect. The learning was.

What's one thing you're over-polishing right now?

#buildinpublic #AI #product`,
  },
  {
    mode: 'blog',
    title: 'Scannable long-form',
    badge: 'Blog',
    prompt: 'How remote teams protect culture in 2026',
    outputSnippet: `## The myth of "async = no culture"

Culture isn't pizza Fridays. It's **shared defaults** when nobody is watching.

### What high-performing teams codify
- Response-time norms (not 24/7)
- Written decisions, not hallway lore
- Rituals that fit timezones

### A simple weekly cadence
Monday: priorities doc  
Wednesday: demo or ship note  
Friday: wins + friction…

`,
  },
  {
    mode: 'twitter',
    title: 'Thread with an open loop',
    badge: 'X thread',
    prompt: 'Why AI demos fail to convert',
    outputSnippet: `1/ Most AI demos look magical and convert terribly.

Here's the pattern I've seen in 20+ product reviews:

2/ They show capability, not consequence.

"Look, it writes."  
Nobody buys "writes." They buy "ships the launch post by Friday."

3/ Fix: open with the job-to-be-done, then show the AI as the lever…

`,
  },
  {
    mode: 'product',
    title: 'Benefit-led product copy',
    badge: 'Product',
    prompt: 'AI writing assistant for founders',
    outputSnippet: `**Stop staring at the blank page.**

The AI Content Assistant turns a rough idea into a draft you can ship — blog posts, LinkedIn, threads, outreach — in the voice you actually want.

- Start from a mode, not a mystery prompt  
- Iterate in chat  
- Copy, export, share  

Built for founders who'd rather talk to customers than fight a cursor.`,
  },
  {
    mode: 'email',
    title: 'Outreach that earns replies',
    badge: 'Email',
    prompt: 'Cold email to Head of Content',
    outputSnippet: `**Subject options**
1. Quick idea for your content workflow  
2. Cutting draft time without more freelancers  
3. {{company}} + AI content loop  

Hi {{first_name}} —

Noticed you're hiring for content while shipping product updates weekly. That usually means the bottleneck is *draft speed*, not ideas.

We help teams turn briefs into first drafts in minutes (you keep the edit).

Open to a 12-min look this week?`,
  },
  {
    mode: 'outline',
    title: 'SEO-ready outline',
    badge: 'Outline',
    prompt: 'Best AI tools for content marketing 2026',
    outputSnippet: `**Titles**
1. Best AI Tools for Content Marketing Teams in 2026  
2. The 2026 Stack: AI Tools Content Teams Actually Use  

**Primary:** AI tools for content marketing  
**Secondary:** content ops, SEO AI, brief-to-draft  

## Outline
### H2 Why "more tools" isn't a strategy
### H2 Evaluation criteria (speed, control, SEO)
### H2 Category map: research → draft → distribute
…`,
  },
]

export function samplesForMode(mode: ContentMode): SampleCard[] {
  const matched = SAMPLE_GALLERY.filter((s) => s.mode === mode)
  if (matched.length) return matched
  // For chat/custom show a rotating subset of gallery
  return SAMPLE_GALLERY.slice(0, 3)
}
