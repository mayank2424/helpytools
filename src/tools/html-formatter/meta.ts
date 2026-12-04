import type { ToolMeta } from '../../kit/types';

/** Preset of code-formatter: Code formatter set to HTML. */
export const meta: ToolMeta = {
  slug: 'html-formatter',
  added: '2026-12-04',
  name: 'HTML formatter',
  category: 'dev',
  base: 'code-formatter',
  preset: { lang: 'html' },
  summary: 'Beautify minified or messy HTML with Prettier, inline <style> and <script> blocks included, right in your browser.',
  keywords: ['html formatter', 'html beautifier', 'format html', 'prettify html', 'html pretty print', 'indent html'],
  wave: 1,
  steps: [
    'Paste HTML code or open a .html file.',
    'HTML is already picked, so the formatted code appears as you type. Adjust indent and line width if you like.',
    'Copy the result or download it as a .html file.',
  ],
  faq: [
    { q: 'Are inline styles and scripts formatted too?', a: 'Yes. CSS inside <style> and JavaScript inside <script> are laid out with Prettier\'s CSS and JavaScript parsers along with the markup.' },
    { q: 'Will it change how my page looks?', a: 'Prettier follows the whitespace rules of HTML, so it avoids adding spaces where they would show between inline elements. That is why some tags break oddly, like a closing > on the next line.' },
    { q: 'Is my code uploaded?', a: 'No. Prettier runs in this tab and the page sends your code nowhere.' },
  ],
};
