import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'meta-tag-preview',
  added: '2026-12-02',
  name: 'Meta tag and link preview checker',
  category: 'dev',
  summary: 'Paste a page’s HTML to preview how its link looks on X, LinkedIn, Slack and Google, and see which Open Graph and meta tags are missing.',
  keywords: ['meta tags', 'open graph', 'og tags', 'og image', 'twitter card', 'link preview', 'social preview', 'seo preview', 'meta description', 'linkedin preview', 'slack unfurl', 'serp preview', 'og debugger'],
  wave: 1,
  steps: [
    'Paste the page’s <head> HTML (or just its meta tags), or press Try an example.',
    'See approximate previews for X, LinkedIn, Slack and a Google result side by side.',
    'Fix the missing or too long tags listed under the previews and paste again.',
  ],
  faq: [
    { q: 'Why does it not fetch my page or its image?', a: 'Nothing leaves your browser on HelpyTools, so the tool never loads URLs. Paste the HTML instead (view the page source and copy the head). Images show only if they are inline data URLs, or if you choose a local image for the preview.' },
    { q: 'Are the previews exact?', a: 'They are close approximations. Each platform changes its layout over time and may crop images or rewrite text, so treat them as a check that the right tags are present and sensible.' },
    { q: 'Which tags matter most?', a: 'A <title>, a meta description, og:title, og:description, an absolute og:image URL (1200 by 630 px suits most platforms), og:url and twitter:card.' },
  ],
};
