import type { ToolContext } from '../../kit/types';
import { h, button, textarea, field, announce, copyButton } from '../../kit/dom';
import { css, cmdBlock, tabs, presentStatement, CLEANER_LINE } from './mackit';
import {
  DISKDEBT_PUBLISHED, SAMPLE_JSON, parseDiskdebtJson, parseShareQuery, isShareQuery, viewFromSummary,
  debtStatement, postTextFor, shareQuery, topRows, gb, ecosystemName, type DebtView, type Summary,
} from './logic';

const CSS = `
.dd-hero { display: flex; flex-direction: column; gap: 14px; }
.dd-soon { display: flex; gap: 10px; align-items: flex-start; }
.dd-trust { font: 500 12px/1.4 var(--mono); color: var(--muted); letter-spacing: 0.02em; }
.dd-eco { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr)); gap: 10px; }
.dd-eco div { padding: 12px 14px; border: 1px solid var(--rule); border-radius: 8px; background: var(--card); font-size: 14px; color: var(--ink-2); }
.dd-eco b { display: block; color: var(--ink); font-weight: 600; margin-bottom: 2px; }
.dd-rows { display: flex; flex-direction: column; gap: 10px; }
.dd-row { display: grid; grid-template-columns: minmax(120px, 160px) 1fr auto; gap: 12px; align-items: center; font-size: 14px; }
.dd-row__n { font: 500 14px/1.2 var(--mono); text-align: right; white-space: nowrap; }
.dd-split { display: flex; height: 12px; border-radius: 999px; overflow: hidden; background: var(--paper-2); border: 1px solid var(--rule); }
.dd-split span:first-child { background: var(--ok); }
.dd-split span:last-child { background: var(--amber); }
.dd-legend { display: flex; flex-wrap: wrap; gap: 14px; font: 400 13px/1.3 var(--mono); color: var(--muted); }
.dd-legend i { display: inline-block; width: 10px; height: 10px; border-radius: 2px; margin-right: 6px; vertical-align: -1px; }
@media (max-width: 560px) { .dd-row { grid-template-columns: 1fr auto; } .dd-row .dd-split { grid-column: 1 / -1; grid-row: 2; } }
`;

const MEASURES: { name: string; what: string }[] = [
  { name: 'Xcode', what: 'DerivedData, simulators, device support files' },
  { name: 'JavaScript', what: 'npm, pnpm, Yarn and Bun caches, node_modules in projects untouched for 30 days' },
  { name: 'Local AI models', what: 'Ollama, LM Studio and Hugging Face downloads' },
  { name: 'Docker', what: 'Images, containers and build cache, as Docker itself reports them' },
  { name: 'Python, Rust, Go', what: 'Package and build caches' },
  { name: 'Homebrew, Java, Ruby', what: 'Package and download caches' },
];

export function mount(root: HTMLElement, ctx: ToolContext) {
  const sharedSlot = h('section', { 'aria-label': 'Shared statement', hidden: true });
  const statementSlot = h('section', { 'aria-label': 'Disk debt statement', hidden: true });
  const breakdown = h('div', { class: 'panel stack', hidden: true });

  // The share link reader.
  if (isShareQuery(location.search)) {
    const r = parseShareQuery(location.search);
    if (!r.ok) ctx.error(r.error);
    else {
      sharedSlot.hidden = false;
      const inner = h('div');
      sharedSlot.append(h('div', { class: 'stack' },
        h('p', { class: 'notice', 'data-shared': '' }, 'Someone shared this statement with you. A share link carries rounded totals only: no file names, no paths, no Mac name.'),
        inner));
      presentStatement(inner, debtStatement(r.value, { shared: true }), ctx.meta, {
        postText: postTextFor(r.value), blurb: 'This came from a diskdebt share link. Run diskdebt to print your own.',
      });
    }
  }

  // The command, with a "launching soon" note while the CLI is unpublished.
  const commands = tabs('Install diskdebt', [
    { label: 'npx', content: cmdBlock('npx diskdebt') },
    { label: 'Homebrew', content: cmdBlock('brew install mayank2424/tap/diskdebt') },
    { label: 'curl', content: cmdBlock('curl -fsSL https://helpytools.site/diskdebt/install | sh') },
  ]);
  const hero = h('section', { class: 'panel dd-hero', 'aria-labelledby': 'dd-cmd-title' },
    h('h2', { class: 'mk-h2', id: 'dd-cmd-title' }, 'How much disk do your dev tools owe you?'),
    h('p', { class: 'muted', style: 'max-width:64ch' }, 'diskdebt is a free command line tool that measures Xcode, node_modules, Docker, package caches and local AI models on your Mac, then tells you how much space you could get back. It only measures: there is no clean command.'),
    DISKDEBT_PUBLISHED ? null : h('p', { class: 'notice dd-soon', 'data-soon': '' }, h('span', { class: 'mk-tag mk-tag--look' }, 'Launching soon'),
      h('span', null, 'diskdebt is not published yet, so these commands will start working on launch day. The statement reader below works today with any diskdebt JSON.')),
    commands,
    h('p', { class: 'dd-trust' }, 'Mac only. Read-only. No account. Nothing leaves your Mac.'),
  );

  const measures = h('section', { class: 'stack', 'aria-labelledby': 'dd-m-title' },
    h('h2', { class: 'mk-h3', id: 'dd-m-title' }, 'What it measures'),
    h('div', { class: 'dd-eco' }, MEASURES.map((m) => h('div', null, h('b', null, m.name), m.what))));

  // The statement reader.
  const area = textarea({ rows: 10, placeholder: '{ "version": 1, "summary": { ... }, "report": { ... } }' });
  const fileIn = h('input', { type: 'file', accept: '.json,application/json', class: 'mk-hidden-input', 'aria-label': 'Open a diskdebt JSON file' }) as HTMLInputElement;
  fileIn.addEventListener('change', async () => {
    const f = fileIn.files?.[0]; fileIn.value = '';
    if (!f) return;
    if (f.size > 20_000_000) { ctx.error(`${f.name} is ${gb(f.size)}, far bigger than diskdebt JSON ever is. Pick the file diskdebt --json wrote.`); return; }
    area.value = await f.text();
    print(false);
  });
  const openBtn = button('Open a .json file', () => fileIn.click(), 'ghost');
  const reader = h('section', { class: 'panel stack', 'aria-labelledby': 'dd-r-title' },
    h('h2', { class: 'mk-h2', id: 'dd-r-title' }, 'Paste your diskdebt --json output, get your statement'),
    h('p', { class: 'muted', style: 'max-width:64ch' }, 'Only the summary block is read. The report block, which can hold paths, is ignored and never shown. Everything stays on this page.'),
    field('diskdebt --json output', area),
    h('div', { class: 'row' }, button('Print statement', () => print(false)), button('Load a sample', () => { area.value = SAMPLE_JSON; print(true); }, 'ghost'),
      h('span', { style: 'position:relative;display:inline-flex' }, openBtn, fileIn)),
  );

  function print(sample: boolean) {
    ctx.error(null);
    const r = parseDiskdebtJson(area.value);
    if (!r.ok) { ctx.error(r.error); statementSlot.hidden = true; breakdown.hidden = true; return; }
    const view = viewFromSummary(r.value);
    presentStatement(statementSlot, debtStatement(view, { sample }), ctx.meta, {
      sample, postText: postTextFor(view), extra: sample ? null : shareBox(r.value),
    });
    paintBreakdown(view);
    statementSlot.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    announce(`Disk debt statement printed: ${gb(view.totalBytes)} outstanding.`);
  }

  function shareBox(s: Summary): HTMLElement {
    const url = `${location.origin}/diskdebt?${shareQuery(s)}`;
    return h('div', { class: 'stack', style: 'gap:6px;margin-top:6px' },
      h('p', { class: 'muted', style: 'font-size:13px;max-width:36ch' }, 'Share link: rounded totals only, no paths.'),
      h('div', { class: 'row' }, copyButton(() => url, 'Copy share link')));
  }

  function paintBreakdown(view: DebtView) {
    const max = Math.max(1, ...view.rows.map((r) => r.bytes));
    const rows = [...view.rows].filter((r) => r.bytes > 0).sort((a, b) => b.bytes - a.bytes);
    const r2 = viewFromParsed();
    breakdown.hidden = false;
    breakdown.replaceChildren(
      h('h2', { class: 'mk-h3' }, 'Every ecosystem'),
      h('div', { class: 'dd-legend' }, h('span', null, h('i', { style: 'background:var(--ok)' }), 'Safe to clear'), h('span', null, h('i', { style: 'background:var(--amber)' }), 'Worth a look')),
      h('div', { class: 'dd-rows', role: 'list' }, rows.map((r) => {
        const eco = r2?.ecosystems.find((e) => e.id === r.id);
        const safe = eco ? eco.safeBytes : 0;
        const review = eco ? eco.reviewBytes : r.bytes;
        const w = (r.bytes / max) * 100;
        return h('div', { class: 'dd-row', role: 'listitem', 'aria-label': `${ecosystemName(r.id)}: ${gb(safe)} safe, ${gb(review)} worth a look` },
          h('span', null, ecosystemName(r.id)),
          h('div', { class: 'dd-split', style: `width:${Math.max(4, w)}%`, 'aria-hidden': 'true' },
            h('span', { style: `width:${r.bytes ? (safe / r.bytes) * 100 : 0}%` }), h('span', { style: `width:${r.bytes ? (review / r.bytes) * 100 : 0}%` })),
          h('span', { class: 'dd-row__n' }, gb(r.bytes)));
      })),
      h('p', { class: 'muted', style: 'font-size:14px' }, `${topRows(view).length > 5 ? 'The statement shows the top five; the rest is folded into Everything else. ' : ''}Sizes can be upper bounds: on APFS, copies can share disk blocks.`),
      h('p', { class: 'notice' }, CLEANER_LINE),
    );
  }
  const viewFromParsed = () => { const r = parseDiskdebtJson(area.value); return r.ok ? r.value : null; };

  root.append(css('diskdebt', CSS), sharedSlot, hero, measures, reader, statementSlot, breakdown);
}
