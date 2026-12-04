import type { ToolMeta } from '../../kit/types';

/** Preset of Header and footer: only today's date, top right. */
export const meta: ToolMeta = {
  slug: 'add-date-to-pdf',
  added: '2026-12-04',
  name: 'Add date to PDF',
  category: 'pdf',
  base: 'pdf-header-footer',
  preset: { 'top-left': '', 'top-center': '', 'top-right': 'Date: {date}', 'bottom-left': '', 'bottom-center': '', 'bottom-right': '' },
  summary: 'Stamp today\'s date on every page of one or many PDFs, in the corner you choose, without uploading them.',
  keywords: ['add date to pdf', 'date stamp pdf', 'stamp pdf with date', 'insert date in pdf', 'pdf date stamp', 'dated pdf'],
  wave: 1,
  steps: ['Drop one or more PDFs.', 'Today\'s date is already set in the header right box. Move it to another box or change the wording if you like.', 'Press Add header and footer and download the stamped PDFs.'],
  faq: [
    { q: 'Which date is used and in what format?', a: 'The {date} token becomes today\'s date from your device\'s clock, written as year, month and day, for example 2026-12-04. To use another date, type it into the box instead of {date}.' },
    { q: 'Can I put the date at the bottom instead?', a: 'Yes. Clear the header right box and type {date} into any footer box. You can also add {page} and {total} for page numbers.' },
    { q: 'Does it change anything else in the PDF?', a: 'No. The date is drawn as text on top of each page. The rest of the content stays as it was.' },
  ],
};
