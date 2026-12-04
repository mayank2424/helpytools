import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'meeting-cost-receipt',
  added: '2026-12-04',
  name: 'Meeting cost receipt',
  category: 'receipts',
  summary: 'See what a meeting costs while it runs: add who is in the room and their rates, start the clock, then print the receipt.',
  keywords: ['meeting cost', 'meeting calculator', 'cost of meetings', 'meeting timer', 'salary cost', 'standup cost', 'how much does this meeting cost'],
  wave: 1,
  steps: ['Add the people in the room in groups, with an hourly rate or a yearly salary.', 'Press Start when the meeting starts, or type how long it ran.', 'Press Print receipt and save or share the statement.'],
  faq: [
    { q: 'How is a yearly salary turned into an hourly rate?', a: 'It is divided by 2,080 hours, which is 52 weeks of 40 hours. Real cost to a company is usually higher once benefits and overheads are added, so treat the result as a floor.' },
    { q: 'Do my numbers go anywhere?', a: 'No. The maths runs in this tab and nothing is sent or stored. Use estimates if you prefer; the receipt only shows group names and totals.' },
    { q: 'Does the timer keep running if I switch tabs?', a: 'Yes. It counts from the time you pressed Start, so it stays right even if the browser slows the tab down in the background.' },
  ],
};
