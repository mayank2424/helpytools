import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'currency-converter',
  added: '2026-12-02',
  name: 'Currency converter',
  category: 'everyday',
  summary: 'Convert between currencies with the European Central Bank’s daily euro reference rates, with the rates’ date and cross rates shown.',
  keywords: ['currency', 'exchange rate', 'convert currency', 'forex', 'usd to inr', 'eur to usd', 'gbp to eur', 'money converter', 'fx rates', 'ecb'],
  wave: 1,
  steps: [
    'Type an amount and choose the currency you have.',
    'Choose the currency you want. The result updates as you type.',
    'Check the date of the reference rates shown above the result.',
  ],
  faq: [
    { q: 'Where do the rates come from?', a: 'From the European Central Bank’s euro foreign exchange reference rates, which it publishes on working days. HelpyTools copies the latest file when the site is built and serves it from its own server, so the page never contacts anyone else.' },
    { q: 'Is this the rate my bank will give me?', a: 'No. These are reference rates published for information. Banks, card networks and money transfer services set their own rates and add fees, so what you pay or receive will differ.' },
    { q: 'How are rates between two non euro currencies worked out?', a: 'Through the euro. The ECB publishes how much of each currency one euro buys, so 1 US dollar in rupees is the rupee rate divided by the dollar rate.' },
    { q: 'Why is my currency missing?', a: 'The ECB publishes reference rates for a set list of around 30 currencies. Others are not included, so they are not offered here.' },
  ],
};
