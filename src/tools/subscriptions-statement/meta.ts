import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'subscriptions-statement',
  added: '2026-12-04',
  name: 'Subscriptions statement',
  category: 'receipts',
  summary: 'List your subscriptions with their price and how often they renew, and get one statement of what they cost a month, a year and a day.',
  keywords: ['subscriptions', 'subscription tracker', 'monthly subscriptions', 'yearly cost', 'recurring payments', 'streaming cost', 'budget', 'how much do I spend'],
  wave: 1,
  steps: ['Add each subscription with its price and whether it renews weekly, monthly, quarterly or yearly. You can also paste a list.', 'Watch the monthly, yearly and daily totals update, biggest first.', 'Press Print statement to save or share it.'],
  faq: [
    { q: 'Is my list saved?', a: 'Only in this browser, so it is still here next time. It is never sent anywhere. Press Clear list to remove it.' },
    { q: 'What can I paste?', a: 'One subscription per line, with a name, a price and optionally how often it renews, for example "Music, 10.99, month" or "Backup 60 yearly". Lines without a price are skipped, and the renewal defaults to monthly.' },
    { q: 'How are weekly prices counted?', a: 'As 52 payments a year. Monthly is 12, quarterly is 4 and yearly is 1. The daily figure is the yearly total divided by 365.' },
  ],
};
