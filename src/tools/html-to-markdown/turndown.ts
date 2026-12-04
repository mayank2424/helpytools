/**
 * HTML to Markdown with turndown plus GitHub flavoured extras (tables, strikethrough, task lists),
 * shared by HTML to Markdown and Word to Markdown. Needs a DOM, so it runs on the page, not in a worker.
 */
import type TurndownService from 'turndown';
import { gfmTableRows, type Align } from './logic';

export interface MdOptions {
  headingStyle?: 'atx' | 'setext';
  bullet?: '-' | '*' | '+';
  codeBlockStyle?: 'fenced' | 'indented';
  /** Keep <img> elements whose src is a data: URL (Word images). */
  keepDataImages?: boolean;
}

type TD = TurndownService;

export async function htmlToMarkdown(html: string, o: MdOptions = {}): Promise<string> {
  const Turndown = (await import('turndown')).default;
  const td: TD = new Turndown({
    headingStyle: o.headingStyle || 'atx',
    bulletListMarker: o.bullet || '-',
    codeBlockStyle: o.codeBlockStyle || 'fenced',
    hr: '---',
    emDelimiter: '*',
    strongDelimiter: '**',
  });
  td.remove(['script', 'style', 'noscript', 'template', 'iframe', 'object', 'embed', 'head', 'meta', 'link'] as never);
  td.addRule('strike', { filter: ['del', 's', 'strike'] as never, replacement: (c: string) => (c.trim() ? `~~${c}~~` : '') });
  td.addRule('taskItem', {
    filter: (n: HTMLElement) => n.nodeName === 'INPUT' && (n as HTMLInputElement).type === 'checkbox' && n.parentNode?.nodeName === 'LI',
    replacement: (_c: string, n: HTMLElement) => ((n as HTMLInputElement).checked || n.hasAttribute('checked') ? '[x] ' : '[ ] '),
  });
  if (o.keepDataImages === false) td.addRule('dropDataImages', { filter: (n: HTMLElement) => n.nodeName === 'IMG' && /^data:/i.test(n.getAttribute('src') || ''), replacement: () => '' });
  td.addRule('table', {
    filter: 'table',
    replacement: (_c: string, node: HTMLElement) => {
      const t = node as HTMLTableElement;
      const rows = Array.from(t.rows);
      if (!rows.length) return '';
      const cell = (c: HTMLTableCellElement) => td.turndown(c.innerHTML).replace(/\n+/g, ' ').replace(/\|/g, '\\|').trim();
      const grid = rows.map((r) => Array.from(r.cells).map(cell));
      const first = rows[0];
      const align: Align[] = Array.from(first.cells).map((c) => {
        const a = (c.getAttribute('align') || c.style.textAlign || '').toLowerCase();
        return a === 'center' || a === 'right' || a === 'left' ? a : null;
      });
      return `\n\n${gfmTableRows(grid, align).join('\n')}\n\n`;
    },
  });
  // Table parts are handled by the table rule above.
  td.keep(['sub', 'sup'] as never);
  const md = td.turndown(html);
  return md.replace(/\[( |x)\] {2,}/g, '[$1] ').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
