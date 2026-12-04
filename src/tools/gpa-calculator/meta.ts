import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'gpa-calculator',
  added: '2026-12-04',
  name: 'GPA calculator',
  category: 'everyday',
  summary: 'Work out your GPA or CGPA from course grades and credits, on the 4.0 letter scale or a 10 point scale, and fold in your GPA so far for a cumulative result.',
  keywords: ['gpa', 'cgpa', 'sgpa', 'grade point average', 'gpa calculator', 'college gpa', '4.0 scale', '10 point scale', 'credits', 'semester gpa', 'cumulative gpa'],
  wave: 1,
  steps: [
    'Pick the 4.0 letter scale or the 10 point scale.',
    'Add each course with its grade and credits.',
    'Read your GPA. Add your GPA so far and its credits to get a cumulative GPA.',
  ],
  faq: [
    { q: 'How is GPA worked out?', a: 'Each grade is turned into grade points, multiplied by the course credits, and the total is divided by the total credits. A 4-credit B counts more than a 1-credit A.' },
    { q: 'Which letter grades does the 4.0 scale use?', a: 'A and A+ are 4.0, A- 3.7, B+ 3.3, B 3.0, B- 2.7, C+ 2.3, C 2.0, C- 1.7, D+ 1.3, D 1.0, D- 0.7 and F 0. Some colleges use slightly different points, so check yours. You can also type grade points as numbers.' },
    { q: 'Can I convert CGPA to a percentage?', a: 'Not reliably here. Each university sets its own conversion (some multiply by 9.5, others use a table), so use the formula your university publishes.' },
  ],
};
