import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'fill-pdf-form',
  added: '2026-12-02',
  name: 'Fill PDF form',
  category: 'pdf',
  summary: 'Find the fillable fields in a PDF form, fill in text, checkboxes, radio buttons and dropdowns, and optionally flatten it.',
  keywords: ['fill form', 'pdf form', 'acroform', 'fillable', 'fill in', 'flatten', 'application form', 'complete form'],
  accepts: ['application/pdf', '.pdf'],
  outputs: ['application/pdf'],
  wave: 1,
  steps: ['Drop a PDF that has fillable fields.', 'Fill in the fields listed by name. Tick Flatten if the answers should no longer be editable.', 'Press Save filled PDF and download it.'],
  faq: [
    { q: 'What does flatten mean?', a: 'Flattening turns the filled fields into ordinary page content. The answers still show and print, but nobody can change them in a PDF reader afterwards.' },
    { q: 'Why does my form show no fields?', a: 'Some forms are just printed lines with no fillable fields, and some use the XFA format, which this tool cannot fill. For a form without fields, use Sign PDF to place text or a signature.' },
    { q: 'Which characters can I type?', a: 'Field text is drawn with Helvetica, which covers Western European languages. Other characters cannot be shown and the page will tell you which field has them.' },
  ],
};
