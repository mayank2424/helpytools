import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'color-converter',
  added: '2026-12-02',
  name: 'Color converter',
  category: 'dev',
  summary: 'Convert colours between HEX, RGB, HSL and OKLCH as you type, with a picker, CSS names and a note when a colour is outside sRGB.',
  keywords: ['color converter', 'colour converter', 'hex to rgb', 'rgb to hex', 'hex to hsl', 'hsl to hex', 'oklch', 'oklch converter', 'color picker', 'css color', 'rgba', 'named colors'],
  wave: 1,
  steps: [
    'Type or paste a colour in any field: HEX, RGB, HSL, OKLCH or a CSS name like tomato.',
    'Or pick one with the colour picker. Every other format updates straight away.',
    'Copy the format you need for your CSS or design file.',
  ],
  faq: [
    { q: 'What is OKLCH and why use it?', a: 'OKLCH describes a colour by lightness, chroma and hue in the OKLab space, where equal steps look roughly equal to the eye. It is supported in modern CSS through the oklch() function and makes palettes and contrast tweaks more predictable than HSL.' },
    { q: 'Why does my OKLCH colour say it is outside sRGB?', a: 'OKLCH can describe colours that ordinary sRGB screens and HEX codes cannot show. The tool clips those to the nearest sRGB channel values for the HEX, RGB and HSL outputs and tells you it did.' },
    { q: 'Does it support transparency?', a: 'Yes. Use 4 or 8 digit HEX, rgba(), hsla() or a "/ alpha" part, and every output keeps the alpha. The native colour picker has no alpha, so picking keeps the alpha you already had.' },
  ],
};
