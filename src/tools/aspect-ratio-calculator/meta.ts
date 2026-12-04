import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'aspect-ratio-calculator',
  added: '2026-12-04',
  name: 'Aspect ratio calculator',
  category: 'image',
  summary: 'Find the aspect ratio of any size, or work out the missing width or height for 16:9, 4:5, 1:1 and other ratios, with even numbers for video.',
  keywords: ['aspect ratio calculator', '16:9 calculator', 'ratio calculator', 'resize keeping ratio', 'video resolution calculator', 'image dimensions calculator', '4:5 size', '9:16 size', 'width height calculator'],
  wave: 1,
  steps: [
    'Type a width and height to see its ratio, or pick a ratio.',
    'Type the one side you know, and the other side is filled in.',
    'Copy the size and use it in your design, export or video settings.',
  ],
  faq: [
    { q: 'What is an aspect ratio?', a: 'The shape of a picture or video: its width compared with its height. 1920 by 1080 and 1280 by 720 are different sizes with the same 16:9 shape.' },
    { q: 'Why round to even numbers?', a: 'Most video encoders need the width and height to be even numbers. Turn it on for video, and leave it off for images when you want the closest size.' },
    { q: 'Can I type my own ratio?', a: 'Yes. Type it as 16:9, 16x9, 16/9 or as a single number such as 2.39.' },
  ],
};
