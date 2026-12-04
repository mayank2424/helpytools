import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'shadow-generator',
  added: '2026-12-02',
  name: 'CSS box shadow generator',
  category: 'dev',
  summary: 'Build layered CSS box shadows with offsets, blur, spread, colour, opacity and inset, preview them live and copy the CSS.',
  keywords: ['box shadow', 'css shadow', 'box-shadow generator', 'shadow generator', 'drop shadow', 'layered shadow', 'elevation', 'inset shadow', 'soft shadow', 'neumorphism'],
  wave: 1,
  steps: [
    'Start from an example or the default layer.',
    'Add, remove and reorder layers, and set offsets, blur, spread, colour, opacity and inset for each.',
    'Copy the box-shadow CSS for your stylesheet.',
  ],
  faq: [
    { q: 'Why layer several shadows?', a: 'Real shadows have a tight dark part close to the object and a wide soft part further away. Stacking a small shadow and a large faint one looks more natural than one big blur.' },
    { q: 'In which order are layers drawn?', a: 'CSS paints the first shadow in the list on top. Use Up and Down to change the order.' },
    { q: 'What does spread do?', a: 'Spread grows (positive) or shrinks (negative) the shadow before it is blurred. A negative spread with a big Y offset gives a shadow that only shows below the box.' },
  ],
};
