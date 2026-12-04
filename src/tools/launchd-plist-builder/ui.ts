import type { ToolContext } from '../../kit/types';
import { h, button, field, input, textarea, checkbox, segmented, copyButton, debounce, announce, id } from '../../kit/dom';
import { makeFile } from '../../kit/files';
import { downloadFile } from '../../kit/download';
import { css, cmdBlock, tabs, sources, tag } from '../diskdebt/mackit';
import { parseAny, PlistError } from '../plist-viewer/logic';
import { agentXml, checkForm, agentCommands, explainAgent, describeCalendar, splitLines, parseEnv, CAL_KEYS, CAL_RANGE, type AgentForm, type Calendar } from './logic';

const CSS = `
.lb-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); gap: 14px; }
.lb-cal { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)) 44px; gap: 8px; align-items: end; }
.lb-cal .input { padding: 8px; }
.lb-cal__rm { width: 44px; min-height: 44px; border: 1px solid var(--rule-strong); border-radius: 8px; background: transparent; color: var(--muted); font-size: 18px; cursor: pointer; }
.lb-cal__rm:hover { color: var(--ink); border-color: var(--ink); }
.lb-desc { font-size: 14px; color: var(--ink-2); }
.lb-msgs { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.lb-msgs li { display: flex; gap: 10px; align-items: flex-start; font-size: 14.5px; }
.lb-xml { margin: 0; font: 400 13.5px/1.55 var(--mono); background: var(--paper-2); border: 1px solid var(--rule); border-radius: 8px; padding: 12px 14px; white-space: pre; overflow: auto; max-height: 560px; tab-size: 4; }
.lb-explain { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 6px; }
@media (max-width: 560px) { .lb-cal { grid-template-columns: repeat(3, minmax(0, 1fr)); } .lb-cal__rm { grid-column: 3; justify-self: end; } }
`;

const EXAMPLE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>Label</key>
	<string>com.example.sync-notes</string>
	<key>ProgramArguments</key>
	<array>
		<string>/opt/homebrew/bin/rsync</string>
		<string>-a</string>
		<string>/Users/you/Notes/</string>
		<string>/Volumes/Backup/Notes/</string>
	</array>
	<key>StartCalendarInterval</key>
	<array>
		<dict><key>Hour</key><integer>9</integer><key>Minute</key><integer>0</integer></dict>
		<dict><key>Hour</key><integer>18</integer><key>Minute</key><integer>0</integer></dict>
	</array>
	<key>StandardErrorPath</key>
	<string>/tmp/sync-notes.err</string>
</dict>
</plist>
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  /* ---------- Build ---------- */
  const label = input({ value: 'com.example.backup', autocomplete: 'off', spellcheck: 'false' });
  const args = textarea({ rows: 4, value: '/usr/local/bin/backup.sh\n--quiet' });
  const wd = input({ placeholder: '/Users/you/project', autocomplete: 'off', spellcheck: 'false' });
  const env = textarea({ rows: 3, placeholder: 'PATH=/opt/homebrew/bin:/usr/bin:/bin' });
  const runAtLoad = checkbox('RunAtLoad: also run once when loaded (at login)', false, () => update());
  const keepAlive = checkbox('KeepAlive: restart it whenever it exits', false, () => update());
  const interval = input({ type: 'number', min: '1', step: '1', value: '3600', inputmode: 'numeric' });
  const stdout = input({ value: '/tmp/backup.log', autocomplete: 'off', spellcheck: 'false' });
  const stderr = input({ value: '/tmp/backup.err', autocomplete: 'off', spellcheck: 'false' });
  let schedule: AgentForm['schedule'] = 'calendar';
  let cal: Calendar[] = [{ Hour: 9, Minute: 30 }];
  const calRows = h('div', { class: 'stack', style: 'gap:10px' });
  const intervalBox = h('div', { hidden: true }, field('StartInterval (seconds)', interval, 'For example 3600 for every hour.'));
  const calBox = h('div', { class: 'stack', style: 'gap:10px' }, h('p', { class: 'lb-desc' }, 'StartCalendarInterval: leave a box empty to mean "any". Weekday 0 or 7 is Sunday.'), calRows,
    h('div', null, button('Add another time', () => { cal.push({ Minute: 0 }); paintCal(); update(); }, 'ghost', { class: 'btn--sm' })));
  const sched = segmented('Schedule', [{ value: 'none', label: 'No schedule' }, { value: 'interval', label: 'Every N seconds' }, { value: 'calendar', label: 'At set times' }], schedule, (v) => {
    schedule = v as AgentForm['schedule']; intervalBox.hidden = schedule !== 'interval'; calBox.hidden = schedule !== 'calendar'; update();
  });

  function paintCal() {
    calRows.replaceChildren(...cal.map((c, i) => {
      const cells = CAL_KEYS.map((k) => {
        const [lo, hi] = CAL_RANGE[k];
        const inp = input({ type: 'number', min: String(lo), max: String(hi), step: '1', inputmode: 'numeric', placeholder: 'any', value: c[k] === undefined ? '' : String(c[k]), 'aria-label': `Time ${i + 1} ${k}` });
        inp.addEventListener('input', () => { const t = inp.value.trim(); c[k] = t === '' ? undefined : Number(t); desc.textContent = describeCalendar(c); update(); });
        return h('div', { class: 'field' }, h('span', { class: 'label', 'aria-hidden': 'true' }, k), inp);
      });
      const desc = h('p', { class: 'lb-desc', style: 'grid-column:1 / -1' }, describeCalendar(c));
      return h('div', { class: 'lb-cal' }, cells,
        h('button', { type: 'button', class: 'lb-cal__rm', 'aria-label': `Remove time ${i + 1}`, disabled: cal.length === 1, onclick: () => { cal.splice(i, 1); paintCal(); update(); } }, '×'), desc);
    }));
  }

  const xmlOut = h('pre', { class: 'lb-xml', tabindex: '0', 'aria-label': 'LaunchAgent plist' });
  const msgs = h('ul', { class: 'lb-msgs', 'aria-live': 'polite' });
  const cmds = h('div', { class: 'stack', style: 'gap:12px' });
  let xml = '';
  const form = (): AgentForm => ({
    label: label.value, args: splitLines(args.value), workingDirectory: wd.value, env: parseEnv(env.value), runAtLoad: runAtLoad.input.checked,
    schedule, startInterval: Number(interval.value), calendar: cal, keepAlive: keepAlive.input.checked, stdout: stdout.value, stderr: stderr.value,
  });
  const fileName = () => `${label.value.trim() || 'com.example.job'}.plist`;
  const dl = button('Download .plist', () => downloadFile(makeFile(xml, fileName(), 'application/x-plist')), '', { class: 'btn--sm' });
  const update = debounce(() => {
    const f = form();
    const { errors, warnings } = checkForm(f, env.value);
    xml = agentXml(f);
    xmlOut.textContent = xml;
    dl.disabled = errors.length > 0;
    msgs.replaceChildren(
      ...errors.map((e) => h('li', null, tag('keep', 'Fix'), h('span', null, e))),
      ...warnings.map((w) => h('li', null, tag('look', 'Check'), h('span', null, w))),
      !errors.length && !warnings.length ? h('li', null, tag('safe', 'Ready'), h('span', null, `Valid for plutil. Save it as ~/Library/LaunchAgents/${fileName()}.`)) : null);
    cmds.replaceChildren(...agentCommands(label.value).map((c) => cmdBlock(c.cmd, c.title === 'Check the file after saving it as' ? `Check the file after saving it as ~/Library/LaunchAgents/${fileName()}` : c.title)));
    announce(errors.length ? `${errors.length} to fix` : 'Plist updated');
  }, 120);
  [label, args, wd, env, interval, stdout, stderr].forEach((x) => x.addEventListener('input', update));

  const build = h('div', { class: 'stack', style: 'gap:20px' },
    h('div', { class: 'split' },
      h('div', { class: 'stack', style: 'gap:16px' },
        field('Label', label, 'A unique reverse-DNS name. It also names the file.'),
        field('ProgramArguments (one per line)', args, 'First line: the program\'s full path. Then each argument on its own line.'),
        h('div', { class: 'field' }, h('span', { class: 'label' }, 'When it runs'), sched), intervalBox, calBox,
        runAtLoad, keepAlive,
        h('div', { class: 'lb-grid' }, field('StandardOutPath', stdout), field('StandardErrorPath', stderr)),
        field('WorkingDirectory (optional)', wd),
        field('EnvironmentVariables (KEY=value per line)', env, 'launchd does not read your shell profile, so set PATH here if the program needs it.')),
      h('div', { class: 'stack', style: 'gap:12px' },
        h('div', { class: 'row', style: 'justify-content:space-between' }, h('p', { class: 'label' }, 'Your LaunchAgent'), h('div', { class: 'row' }, copyButton(() => xml), dl)),
        xmlOut, msgs)),
    h('section', { class: 'stack', 'aria-labelledby': 'lb-cmds' }, h('h2', { class: 'mk-h3', id: 'lb-cmds' }, 'Load, check and remove it'), cmds));

  /* ---------- Explain ---------- */
  const pasteId = id('lb-paste');
  const paste = textarea({ rows: 12, id: pasteId, placeholder: 'Paste a launchd plist here (XML), or open a .plist file.' });
  const fileIn = h('input', { type: 'file', accept: '.plist,application/x-plist,.xml', class: 'mk-hidden-input', 'aria-label': 'Open a plist file' }) as HTMLInputElement;
  const explanation = h('div', { class: 'stack', 'aria-live': 'polite' });
  const explain = (text: string | Uint8Array) => {
    ctx.error(null);
    if (typeof text === 'string' && !text.trim()) { explanation.replaceChildren(); return; }
    try {
      const v = parseAny(typeof text === 'string' ? new TextEncoder().encode(text) : text).value;
      const e = explainAgent(v);
      explanation.replaceChildren(
        h('h3', { class: 'mk-h3', 'data-explain-title': '' }, e.title),
        h('ol', { class: 'lb-explain', 'data-explain': '' }, e.lines.map((l) => h('li', null, l))),
        e.warnings.length ? h('ul', { class: 'lb-msgs' }, e.warnings.map((w) => h('li', null, tag('look', 'Note'), h('span', null, w)))) : null,
        e.other.length ? h('p', { class: 'muted', style: 'font-size:14px' }, `Other keys not explained here: ${e.other.join(', ')}.`) : null);
      announce(`${e.title}: ${e.lines.length} lines of explanation.`);
    } catch (err) {
      explanation.replaceChildren();
      ctx.error(err instanceof PlistError || err instanceof Error ? `This is not a launchd plist this page can read: ${err.message}` : String(err));
    }
  };
  paste.addEventListener('input', debounce(() => explain(paste.value), 250));
  fileIn.addEventListener('change', async () => {
    const f = fileIn.files?.[0]; fileIn.value = '';
    if (!f) return;
    const b = new Uint8Array(await f.arrayBuffer());
    paste.value = new TextDecoder().decode(b).startsWith('bplist') ? '(binary plist opened from a file)' : new TextDecoder().decode(b);
    explain(b);
  });
  const explainPane = h('div', { class: 'split' },
    h('div', { class: 'stack' }, field('launchd plist', paste),
      h('div', { class: 'row' }, h('span', { style: 'position:relative;display:inline-flex' }, button('Open a .plist file', () => fileIn.click(), 'ghost'), fileIn),
        button('Try an example', () => { paste.value = EXAMPLE_XML; explain(EXAMPLE_XML); }, 'ghost')),
      h('p', { class: 'muted', style: 'font-size:13px' }, 'Your own agents are in ~/Library/LaunchAgents. Apps install theirs in /Library/LaunchAgents and /Library/LaunchDaemons.')),
    h('div', { class: 'stack' }, h('p', { class: 'label' }, 'What it does'), explanation));

  root.append(css('launchd-plist-builder', CSS),
    tabs('Mode', [{ label: 'Build', content: build }, { label: 'Explain', content: explainPane }], () => ctx.error(null)),
    sources([
      { label: 'launchd.plist(5) manual page', href: 'https://keith.github.io/xcode-man-pages/launchd.plist.5.html' },
      { label: 'launchctl(1) manual page', href: 'https://keith.github.io/xcode-man-pages/launchctl.1.html' },
    ]));
  paintCal();
  update();
}
