import type { ToolContext } from '../../kit/types';
import { h, button, textarea, field, debounce, announce, dropZone } from '../../kit/dom';
import { formatBytes, plural } from '../../kit/format';
import { css, folderPicker, sources, tag, CHECKED, type PickedFolder } from '../diskdebt/mackit';
import { validateSkill, SOURCES, RULES, type SkillReport, type Check } from './logic';

const CSS = `
.sk-checks { list-style: none; margin: 0; padding: 0; border: 1px solid var(--rule); border-radius: 8px; background: var(--card); }
.sk-check { display: grid; grid-template-columns: 64px 1fr; gap: 4px 12px; padding: 10px 14px; border-bottom: 1px solid var(--rule); align-items: start; }
.sk-check:last-child { border-bottom: 0; }
.sk-check .mk-tag { justify-content: center; margin-top: 2px; }
.sk-check__label { font-weight: 500; }
.sk-check__detail { grid-column: 2; font-size: 14px; color: var(--ink-2); }
.sk-check__items { grid-column: 2; margin: 0; padding-left: 18px; font: 400 13px/1.6 var(--mono); color: var(--ink-2); word-break: break-all; }
.sk-check__src { grid-column: 2; font: 400 12px/1.3 var(--mono); color: var(--muted); }
.sk-verdict { padding: 14px 16px; border-radius: 8px; font-weight: 600; }
.sk-verdict.is-ok { background: var(--ok-soft); color: var(--ok); }
.sk-verdict.is-bad { background: var(--err-soft); color: var(--err); }
.sk-verdict.is-warn { background: var(--amber-soft); color: var(--amber-text); }
`;

const EXAMPLE = `---
name: Release Notes Helper
description: I can help with various things about releases
---
# Release notes

1. Read the merged pull requests with \`scripts/list_prs.sh\`.
2. Group them using the categories in [CATEGORIES.md](CATEGORIES.md).
`;

const TAGS: Record<Check['status'], ['safe' | 'keep' | 'look' | 'info', string]> = { pass: ['safe', 'Pass'], fail: ['keep', 'Fail'], warn: ['look', 'Hint'], info: ['info', 'Note'] };
const SRC_LABEL = { anthropic: 'Anthropic rule', spec: 'Agent Skills spec', practices: 'Best practice' } as const;

interface FolderFiles { dirName: string; text: string; files: { path: string; size: number }[] }

export function mount(root: HTMLElement, ctx: ToolContext) {
  const area = textarea({ rows: 12, placeholder: '---\nname: my-skill\ndescription: What it does. Use when ...\n---\n# Instructions' });
  const out = h('div', { class: 'stack', 'aria-live': 'polite' });
  let folder: FolderFiles | null = null;
  let yaml: ((s: string) => unknown) | null = null;
  const source = h('p', { class: 'muted', style: 'font-size:14px' });

  const loadYaml = async () => { if (!yaml) { const m = await import('js-yaml'); yaml = (s: string) => m.load(s); } return yaml; };

  async function check() {
    const text = area.value;
    if (!text.trim()) { out.replaceChildren(h('p', { class: 'muted' }, 'Results appear here.')); return; }
    const r = validateSkill(folder ? { text, dirName: folder.dirName, files: folder.files } : { text }, await loadYaml());
    paint(r);
  }
  const later = debounce(check, 250);
  area.addEventListener('input', () => { later(); });

  function paint(r: SkillReport) {
    const verdict = r.failures
      ? h('p', { class: 'sk-verdict is-bad', 'data-verdict': '' }, `${plural(r.failures, 'rule')} not met${r.warnings ? `, ${plural(r.warnings, 'hint')}` : ''}.`)
      : r.warnings ? h('p', { class: 'sk-verdict is-warn', 'data-verdict': '' }, `Valid, with ${plural(r.warnings, 'hint')} to consider.`)
        : h('p', { class: 'sk-verdict is-ok', 'data-verdict': '' }, 'Valid. Every documented rule is met.');
    const stats = h('div', { class: 'stat-row' },
      h('div', { class: 'stat' }, h('span', null, 'Body lines'), h('b', null, String(r.bodyLines))),
      h('div', { class: 'stat' }, h('span', null, 'Body tokens, about'), h('b', null, r.bodyTokens.toLocaleString('en-US'))),
      r.fileCount !== undefined ? h('div', { class: 'stat' }, h('span', null, 'Files'), h('b', null, String(r.fileCount))) : null,
      r.folderBytes !== undefined ? h('div', { class: 'stat' }, h('span', null, 'Folder size'), h('b', null, formatBytes(r.folderBytes))) : null);
    out.replaceChildren(verdict, stats, h('ul', { class: 'sk-checks', 'aria-label': 'Checks' }, r.checks.map((c) => {
      const [k, l] = TAGS[c.status];
      return h('li', { class: 'sk-check', 'data-check': c.id, 'data-status': c.status }, tag(k, l), h('span', { class: 'sk-check__label' }, c.label),
        c.detail ? h('p', { class: 'sk-check__detail' }, c.detail) : null,
        c.items?.length ? h('ul', { class: 'sk-check__items' }, c.items.map((i) => h('li', null, i))) : null,
        c.source ? h('span', { class: 'sk-check__src' }, SRC_LABEL[c.source]) : null);
    })));
    announce(verdict.textContent || '');
  }

  async function fromFolder(p: PickedFolder) {
    ctx.error(null);
    let all: { path: string; file?: File; size: number; get?: () => Promise<File> }[] = [];
    let top = p.name;
    try {
      if (p.kind === 'files') {
        all = p.files.map((f) => { const rel = ((f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name).split('/').slice(1).join('/'); return { path: rel, file: f, size: f.size }; });
      } else {
        type H = { kind: string; name: string; getFile(): Promise<File>; values(): AsyncIterable<H> };
        const walk = async (d: H, pre: string) => {
          for await (const e of d.values()) {
            const path = pre ? `${pre}/${e.name}` : e.name;
            if (e.kind === 'file') { const f = await e.getFile(); all.push({ path, file: f, size: f.size }); } else if (all.length < 5000) await walk(e, path);
          }
        };
        await walk(p.handle as H, '');
      }
    } catch (e) { ctx.error(`The folder could not be read: ${e instanceof Error ? e.message : String(e)}`); return; }
    let skill = all.find((f) => f.path === 'SKILL.md');
    if (!skill) {
      // The parent of a skill folder was chosen: use the first sub-folder with a SKILL.md.
      const nested = all.filter((f) => /^[^/]+\/SKILL\.md$/.test(f.path));
      if (nested.length) {
        top = nested[0].path.split('/')[0];
        all = all.filter((f) => f.path.startsWith(`${top}/`)).map((f) => ({ ...f, path: f.path.slice(top.length + 1) }));
        skill = all.find((f) => f.path === 'SKILL.md');
      }
    }
    if (!skill || !skill.file) { ctx.error(`${p.name} has no SKILL.md. A skill folder holds a file named SKILL.md (in capitals) at its top.`); return; }
    const text = await skill.file.text();
    folder = { dirName: top, text, files: all.map((f) => ({ path: f.path, size: f.size })) };
    area.value = text;
    source.textContent = `Checking the folder ${top} (${plural(all.length, 'file')}). Edits below are checked against the same folder.`;
    check();
  }

  const picker = folderPicker({ label: 'Choose a skill folder', onPick: fromFolder, onError: (m) => ctx.error(m) });
  const drop = dropZone({
    accept: ['.md', 'text/markdown', 'text/plain'], label: 'Or drop a SKILL.md file', hint: 'Checked in your browser. Nothing is uploaded.',
    onFiles: async ([f]) => { ctx.error(null); const t = await f.text(); if (t.includes('\u0000')) { ctx.error(`${f.name} is not a text file. Choose SKILL.md.`); return; } folder = null; area.value = t; source.textContent = `Checking ${f.name} on its own. Choose the folder to also check the files it mentions.`; check(); },
    onReject: (bad) => ctx.error(`${bad[0].name} is not a Markdown file. Choose SKILL.md or the skill folder.`),
  });
  drop.style.minHeight = '120px';

  root.append(css('skill-md-validator', CSS),
    h('div', { class: 'split' },
      h('div', { class: 'stack' },
        h('div', { class: 'row' }, picker.el, button('Try an example', () => { folder = null; area.value = EXAMPLE; source.textContent = 'An example with problems on purpose.'; check(); }, 'ghost')),
        drop, source,
        field('SKILL.md', area)),
      h('div', { class: 'stack' }, out,
        h('p', { class: 'muted', style: 'font-size:13px' }, `Rules: name up to ${RULES.nameMax} characters of lowercase letters, numbers and hyphens, without "anthropic" or "claude"; description up to ${RULES.descriptionMax.toLocaleString('en-US')} characters, no XML tags; body under ${RULES.bodyLines} lines. Hints follow Anthropic's best practices.`),
        sources(Object.values(SOURCES), CHECKED))));
  out.replaceChildren(h('p', { class: 'muted' }, 'Results appear here.'));
  const md = ctx.initialFiles.find((f) => /\.md$/i.test(f.name));
  if (md) md.text().then((t) => { area.value = t; check(); });
}
