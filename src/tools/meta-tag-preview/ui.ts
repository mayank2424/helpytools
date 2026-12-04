import type { ToolContext } from '../../kit/types';
import { h, debounce, announce, objectUrlSlot } from '../../kit/dom';
import { css, textInput, fileButton } from '../json-formatter/devkit';
import { extract, checks, resolve, breadcrumb, truncate, looksLikeBareUrl, hasAnyTag, canShowImage, type Resolved, type Check } from './logic';

const EXAMPLE = `<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Pricing a side project: notes after 90 days</title>
  <meta name="description" content="How I priced a small Mac app, what I got wrong in the first month, and the numbers after ninety days of sales.">
  <link rel="canonical" href="https://www.example.com/blog/pricing-notes">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="Example Notes">
  <meta property="og:title" content="Pricing a side project">
  <meta property="og:description" content="What I got wrong in the first month, and the numbers after ninety days.">
  <meta property="og:url" content="https://www.example.com/blog/pricing-notes">
  <meta property="og:image" content="https://www.example.com/img/pricing-cover.png">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:site" content="@example">
</head>`;

const CSS = `
.mt-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); gap: 16px; }
.mt-card { display: flex; flex-direction: column; gap: 8px; }
.mt-box { border: 1px solid var(--rule-strong); border-radius: 12px; overflow: hidden; background: var(--card); }
.mt-img { display: grid; place-items: center; aspect-ratio: 1.91 / 1; background: var(--paper-2); color: var(--muted); font: 400 12px/1.4 var(--mono); padding: 12px; text-align: center; word-break: break-all; overflow: hidden; }
.mt-img img { width: 100%; height: 100%; object-fit: cover; }
.mt-img.has-img { padding: 0; }
.mt-body { padding: 10px 12px 12px; display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.mt-dom { font-size: 13px; color: var(--muted); }
.mt-title { font-weight: 600; font-size: 15px; line-height: 1.3; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; word-break: break-word; }
.mt-desc { font-size: 14px; color: var(--ink-2); overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; word-break: break-word; }
.mt-small { display: grid; grid-template-columns: 120px minmax(0, 1fr); }
.mt-small .mt-img { aspect-ratio: 1 / 1; font-size: 10px; padding: 6px; }
.mt-slack { border: 0; border-left: 4px solid var(--rule-strong); border-radius: 0; padding: 2px 0 2px 12px; background: transparent; display: flex; flex-direction: column; gap: 4px; }
.mt-slack .mt-title { color: var(--amber-text); }
.mt-slack .mt-img { max-width: 360px; border-radius: 8px; }
.mt-google { border: 0; background: transparent; display: flex; flex-direction: column; gap: 4px; }
.mt-google .mt-crumb { font-size: 13px; color: var(--ink-2); word-break: break-all; }
.mt-google .mt-gt { font-size: 19px; line-height: 1.3; color: var(--amber-text); }
.mt-google .mt-desc { -webkit-line-clamp: 3; }
.mt-val { overflow-wrap: anywhere; }
@media (max-width: 560px) {
  .mt-table thead { display: none; }
  .mt-table tr { display: grid; grid-template-columns: minmax(0, 1fr) auto; border-bottom: 1px solid var(--rule); }
  .mt-table td { border-bottom: 0; }
  .mt-table td:nth-child(3) { grid-column: 1 / -1; padding-top: 0; }
}
.mt-lvl { font: 600 12px/1 var(--mono); text-transform: uppercase; letter-spacing: 0.05em; white-space: nowrap; }
.mt-lvl--missing { color: var(--err); }
.mt-lvl--warn { color: var(--amber-text); }
.mt-lvl--ok { color: var(--ok); }
.mt-lvl--info { color: var(--muted); }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const slot = objectUrlSlot();
  let localImage = '';
  const input = textInput('Page HTML or meta tags', {
    placeholder: 'Paste the <head> of your page, or just the <meta> tags.', rows: 14, example: () => EXAMPLE, onInput: () => schedule(),
  });
  const pick = fileButton('Use a local image', ['image/*'], (f) => {
    if (!f.type.startsWith('image/')) { ctx.error(`${f.name} is not an image.`); return; }
    localImage = slot(f); run();
  });
  const previews = h('div', { class: 'mt-grid', hidden: true });
  const tableBody = h('tbody');
  const table = h('div', { class: 'table-wrap', hidden: true }, h('table', { class: 'table mt-table' },
    h('caption', { class: 'sr-only' }, 'Tag checks'),
    h('thead', null, h('tr', null, h('th', null, 'Tag'), h('th', null, 'Status'), h('th', null, 'Notes'))), tableBody));
  const summary = h('p', { class: 'muted' }, 'Previews appear here once you paste some HTML.');

  const imageEl = (url: string, label: string) => {
    const src = localImage || (canShowImage(url) ? url : '');
    if (src) return h('div', { class: 'mt-img has-img' }, h('img', { src, alt: `${label} preview image` }));
    return h('div', { class: 'mt-img' }, url ? `Image not loaded: ${url}` : 'No image tag');
  };
  const titleOf = (r: Resolved) => r.title || 'No title';

  const card = (heading: string, body: HTMLElement) => h('section', { class: 'mt-card', 'aria-label': `${heading} preview` }, h('h3', { class: 'label' }, heading), body);

  function render(html: string) {
    const t = extract(html);
    const r = resolve(t);
    const dom = r.og.domain || 'add og:url for the domain';
    const xLarge = r.x.card === 'summary_large_image';
    const xBox = xLarge
      ? h('div', { class: 'mt-box' }, imageEl(r.x.image, 'X'), h('div', { class: 'mt-body' }, h('span', { class: 'mt-dom' }, r.x.domain || dom), h('span', { class: 'mt-title' }, titleOf(r.x)), h('span', { class: 'mt-desc' }, r.x.description)))
      : h('div', { class: 'mt-box mt-small' }, imageEl(r.x.image, 'X'), h('div', { class: 'mt-body' }, h('span', { class: 'mt-dom' }, r.x.domain || dom), h('span', { class: 'mt-title' }, titleOf(r.x)), h('span', { class: 'mt-desc' }, r.x.description)));
    const li = h('div', { class: 'mt-box' }, imageEl(r.og.image, 'LinkedIn'), h('div', { class: 'mt-body' }, h('span', { class: 'mt-title' }, titleOf(r.og)), h('span', { class: 'mt-dom' }, dom)));
    const slack = h('div', { class: 'mt-slack' }, h('span', { class: 'mt-dom', style: 'font-weight:600;color:var(--ink)' }, r.og.site || dom), h('span', { class: 'mt-title' }, titleOf(r.og)), r.og.description ? h('span', { class: 'mt-desc' }, r.og.description) : null, r.og.image || localImage ? imageEl(r.og.image, 'Slack') : null);
    const google = h('div', { class: 'mt-google' }, h('span', { class: 'mt-crumb' }, breadcrumb(t) || dom), h('span', { class: 'mt-gt' }, truncate(titleOf(r.google), 60)), h('span', { class: 'mt-desc' }, r.google.description ? truncate(r.google.description, 160) : 'No description: Google picks text from the page.'));
    previews.replaceChildren(card(`X (${xLarge ? 'large image card' : r.x.card === 'summary' ? 'summary card' : r.x.card})`, xBox), card('LinkedIn', li), card('Slack', slack), card('Google search result', google));
    const list = checks(t);
    tableBody.replaceChildren(...list.map((c: Check) => h('tr', null, h('td', { class: 'mono', style: 'white-space:nowrap' }, c.tag),
      h('td', null, h('span', { class: `mt-lvl mt-lvl--${c.level}` }, { missing: 'Missing', warn: 'Check', ok: 'OK', info: 'Optional' }[c.level])),
      h('td', null, c.note, c.value ? h('div', { class: 'muted dv-small mt-val' }, truncate(c.value, 200)) : null))));
    const missing = list.filter((c) => c.level === 'missing').length, warn = list.filter((c) => c.level === 'warn').length;
    summary.textContent = missing || warn ? `${missing} missing, ${warn} to check.` : 'All the main tags are present.';
    previews.hidden = table.hidden = false;
    announce(summary.textContent);
  }

  const schedule = debounce(() => run(), 200);
  function run() {
    const v = input.area.value;
    if (!v.trim()) { ctx.error(null); previews.hidden = table.hidden = true; summary.textContent = 'Previews appear here once you paste some HTML.'; return; }
    if (looksLikeBareUrl(v)) { ctx.error('That looks like a web address. HelpyTools never fetches pages, so paste the page’s HTML instead: open the page, view its source and copy the <head>.'); previews.hidden = table.hidden = true; return; }
    if (!hasAnyTag(v)) { ctx.error('No HTML tags found. Paste the page’s <head> HTML or a list of <meta> tags.'); previews.hidden = table.hidden = true; return; }
    ctx.error(null);
    render(v);
  }

  input.actions.prepend(pick);
  root.append(css('meta-tag-preview', CSS), input.el,
    h('p', { class: 'muted dv-small' }, 'Remote images are never loaded, so nothing leaves your browser. Use a local image to see the previews with your picture.'),
    summary, previews, table);
}
