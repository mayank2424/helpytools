/**
 * Markdown to safe HTML, shared by the Markdown editor and Markdown to HTML. marked and DOMPurify are loaded
 * on first use so the page script stays small.
 */

export interface RenderOptions {
  /** Treat single line breaks as <br>. */
  breaks?: boolean;
  /** Give headings id attributes so they can be linked to. */
  headingIds?: boolean;
  /** Drop images that point at other websites (for live previews: loading them would contact that site). */
  blockRemote?: boolean;
}

type Purify = typeof import('dompurify').default;
let libs: Promise<{ marked: typeof import('marked'); purify: Purify }> | null = null;
let blockRemote = false;

function load() {
  if (!libs) {
    libs = Promise.all([import('marked'), import('dompurify')]).then(([marked, dp]) => {
      const purify = dp.default;
      purify.addHook('afterSanitizeAttributes', (node) => {
        const el = node as Element;
        if (el.tagName === 'A' && el.getAttribute('href')) {
          const href = el.getAttribute('href') || '';
          if (/^https?:/i.test(href)) { el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener noreferrer'); }
        }
        if (el.tagName === 'INPUT' && el.getAttribute('type') === 'checkbox') el.setAttribute('aria-label', el.hasAttribute('checked') ? 'Done' : 'Not done');
        if (blockRemote && (el.tagName === 'IMG' || el.tagName === 'SOURCE' || el.tagName === 'VIDEO' || el.tagName === 'AUDIO')) {
          const src = el.getAttribute('src') || '';
          if (src && !/^(data:|blob:)/i.test(src)) {
            el.setAttribute('data-blocked-src', src);
            el.removeAttribute('src');
            el.removeAttribute('srcset');
            if (el.tagName === 'IMG') el.setAttribute('alt', `${el.getAttribute('alt') || 'Image'} (not loaded in the preview: it is on another website)`);
          }
        }
      });
      return { marked, purify };
    });
  }
  return libs;
}

export function slugify(text: string): string {
  return text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036F]/g, '').replace(/<[^>]+>/g, '').replace(/[^\p{L}\p{N}\s-]/gu, '').trim().replace(/\s+/g, '-');
}

/** Render Markdown (GitHub flavoured) to sanitised HTML. */
export async function renderMarkdown(md: string, o: RenderOptions = {}): Promise<string> {
  const { marked, purify } = await load();
  const m = new marked.Marked({ gfm: true, breaks: !!o.breaks });
  if (o.headingIds) {
    const used = new Map<string, number>();
    m.use({
      renderer: {
        heading(this: { parser: { parseInline(t: unknown): string } }, tok: { tokens: unknown; depth: number; text: string }) {
          const inner = this.parser.parseInline(tok.tokens);
          let slug = slugify(tok.text) || 'section';
          const n = used.get(slug) || 0;
          used.set(slug, n + 1);
          if (n) slug = `${slug}-${n}`;
          return `<h${tok.depth} id="${slug}">${inner}</h${tok.depth}>\n`;
        },
      },
    } as never);
  }
  const raw = m.parse(md, { async: false }) as string;
  blockRemote = !!o.blockRemote;
  try {
    return purify.sanitize(raw, { ADD_ATTR: ['target'] }) as string;
  } finally { blockRemote = false; }
}

/** Typography for rendered Markdown, scoped to .md-prose. Uses only the site's CSS variables. */
export const PROSE_CSS = `
.md-prose { font: 400 16px/1.65 var(--sans); color: var(--ink); overflow-wrap: anywhere; }
.md-prose > :first-child { margin-top: 0; }
.md-prose h1, .md-prose h2, .md-prose h3, .md-prose h4, .md-prose h5, .md-prose h6 { margin: 1.4em 0 0.5em; line-height: 1.2; letter-spacing: -0.01em; }
.md-prose h1 { font-size: 1.9em; } .md-prose h2 { font-size: 1.45em; padding-bottom: 0.2em; border-bottom: 1px solid var(--rule); }
.md-prose h3 { font-size: 1.2em; } .md-prose h4, .md-prose h5, .md-prose h6 { font-size: 1em; }
.md-prose p, .md-prose ul, .md-prose ol, .md-prose blockquote, .md-prose pre, .md-prose table { margin: 0 0 1em; }
.md-prose ul, .md-prose ol { padding-left: 1.5em; }
.md-prose li + li { margin-top: 0.25em; }
.md-prose li > input[type=checkbox] { margin: 0 0.4em 0 -1.3em; vertical-align: -1px; }
.md-prose a { color: var(--amber-text); }
.md-prose code { font: 400 0.88em/1.5 var(--mono); background: var(--paper-2); padding: 0.1em 0.35em; border-radius: 4px; }
.md-prose pre { background: var(--paper-2); border: 1px solid var(--rule); border-radius: 8px; padding: 12px 14px; overflow-x: auto; }
.md-prose pre code { background: none; padding: 0; font-size: 13.5px; }
.md-prose blockquote { border-left: 3px solid var(--rule-strong); padding: 0.1em 0 0.1em 1em; color: var(--ink-2); }
.md-prose table { border-collapse: collapse; display: block; overflow-x: auto; max-width: 100%; }
.md-prose th, .md-prose td { border: 1px solid var(--rule); padding: 6px 10px; text-align: left; }
.md-prose th { background: var(--paper-2); font-weight: 600; }
.md-prose img { max-width: 100%; height: auto; }
.md-prose hr { border: 0; border-top: 1px solid var(--rule); margin: 1.6em 0; }
`;

/** A complete HTML page with clean, readable CSS (light and dark) around rendered Markdown. */
export function standalonePage(title: string, body: string): string {
  const esc = title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc}</title>
<style>
:root { color-scheme: light dark; --bg: #fdfcf9; --fg: #1b1a17; --muted: #5c574c; --rule: #ddd6c8; --code: #f1ede4; --link: #8f4a00; }
@media (prefers-color-scheme: dark) { :root { --bg: #161512; --fg: #ede7da; --muted: #a9a293; --rule: #3a362e; --code: #211f1b; --link: #f0b45a; } }
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--fg); font: 17px/1.65 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; }
main { max-width: 720px; margin: 0 auto; padding: 48px 20px 80px; overflow-wrap: anywhere; }
h1, h2, h3, h4, h5, h6 { line-height: 1.2; margin: 1.6em 0 0.5em; }
h1 { font-size: 2.1em; margin-top: 0; } h2 { font-size: 1.5em; padding-bottom: 0.2em; border-bottom: 1px solid var(--rule); } h3 { font-size: 1.2em; }
p, ul, ol, blockquote, pre, table { margin: 0 0 1em; }
a { color: var(--link); }
code { font: 0.88em/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; background: var(--code); padding: 0.1em 0.35em; border-radius: 4px; }
pre { background: var(--code); border: 1px solid var(--rule); border-radius: 8px; padding: 14px 16px; overflow-x: auto; }
pre code { background: none; padding: 0; }
blockquote { border-left: 3px solid var(--rule); padding-left: 1em; color: var(--muted); }
table { border-collapse: collapse; display: block; overflow-x: auto; }
th, td { border: 1px solid var(--rule); padding: 6px 12px; text-align: left; }
th { background: var(--code); }
img { max-width: 100%; height: auto; }
hr { border: 0; border-top: 1px solid var(--rule); margin: 2em 0; }
</style>
</head>
<body>
<main>
${body}
</main>
</body>
</html>
`;
}

/** The first heading (or first line) of a Markdown text, for page titles and file names. */
export function titleOf(md: string, fallback = 'Document'): string {
  const h = md.match(/^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/m);
  const t = (h ? h[1] : md.split('\n').find((l) => l.trim()) || '').replace(/[*_`[\]]/g, '').trim();
  return t.slice(0, 120) || fallback;
}
