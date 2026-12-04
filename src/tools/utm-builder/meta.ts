import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'utm-builder',
  added: '2026-12-04',
  name: 'UTM link builder',
  category: 'social',
  summary: 'Add campaign tags to a link so your analytics can tell which post, email or ad sent each visitor. Fill in the source, medium and campaign, then copy the link.',
  keywords: ['utm builder', 'utm link builder', 'campaign url builder', 'utm generator', 'utm parameters', 'tracking link', 'utm_source', 'campaign link', 'marketing link builder'],
  wave: 1,
  steps: [
    'Paste the page address you want to share.',
    'Fill in where the link will be posted (source), the kind of channel (medium) and the campaign name.',
    'Copy the finished link and use it in your post, email or ad.',
  ],
  faq: [
    { q: 'What are UTM tags?', a: 'Short labels added to the end of a link, such as utm_source=newsletter. Analytics tools read them to show which post, email or ad a visitor came from.' },
    { q: 'What should I put in source, medium and campaign?', a: 'Source is the place the link lives, like newsletter, x or youtube. Medium is the kind of channel, like email, social or cpc. Campaign is your own name for the push, like spring-sale.' },
    { q: 'Why lower case with dashes?', a: 'Analytics tools treat "Email" and "email" as different values, so mixed spelling splits your numbers. Keeping everything lower case with dashes avoids that. You can turn this off.' },
  ],
};
