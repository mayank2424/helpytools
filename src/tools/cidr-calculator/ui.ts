import type { ToolContext } from '../../kit/types';
import { h, input, field, button, debounce, announce } from '../../kit/dom';
import { css, valueRow } from '../json-formatter/devkit';
import { calc, groupDigits } from './logic';

const EXAMPLES = ['192.168.1.130/26', '10.0.0.5 255.255.255.0', '2001:db8:abcd:12::5/48'];

export function mount(root: HTMLElement, ctx: ToolContext) {
  const ip = input({ placeholder: '192.168.1.10/24', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off', class: 'input dv-mono' });
  const stats = h('div', { class: 'stat-row' });
  const rows = h('div', { class: 'stack' });
  const note = h('p', { class: 'notice', hidden: true });
  const out = h('div', { class: 'panel stack', 'aria-live': 'polite' }, h('p', { class: 'dv-empty' }, 'Type an address to see its subnet.'));
  let ex = 0;

  ip.addEventListener('input', debounce(() => run(), 120));
  root.append(css('cidr-calculator', '.stat b { word-break: break-all; }'),
    h('div', { class: 'toolbar' },
      h('div', { style: 'flex:1 1 280px;min-width:0' }, field('IP address with prefix or mask', ip, 'Examples: 192.168.1.10/24, 10.0.0.5 255.255.255.0, 2001:db8::/32')),
      button('Try an example', () => { ip.value = EXAMPLES[ex++ % EXAMPLES.length]; run(); }, 'ghost')),
    stats, out);

  function stat(label: string, value: string) { return h('div', { class: 'stat' }, h('b', null, value), h('span', null, label)); }
  function line(label: string, v: string) { const r = valueRow(label); r.set(v); return r.el; }

  function run() {
    const r = calc(ip.value);
    if (!r) { ctx.error(null); stats.replaceChildren(); out.replaceChildren(h('p', { class: 'dv-empty' }, 'Type an address to see its subnet.')); return; }
    if ('error' in r) { ctx.error(r.error); return; }
    ctx.error(null);
    if (r.version === 4) {
      stats.replaceChildren(stat('Usable hosts', r.usable.toLocaleString('en-US')), stat('Addresses', r.total.toLocaleString('en-US')), stat('Prefix', `/${r.prefix}`));
      rows.replaceChildren(
        line('Network (CIDR)', r.cidr), line('Network address', r.network), line('Broadcast address', r.broadcast ?? 'None'),
        line('First usable host', r.firstHost), line('Last usable host', r.lastHost), line('Netmask', r.netmask), line('Wildcard mask', r.wildcard),
        line('Netmask in binary', r.binaryMask), line('Address type', r.type));
      note.hidden = !r.note; note.textContent = r.note || '';
      announce(`${r.cidr}, ${r.usable} usable hosts`);
    } else {
      stats.replaceChildren(stat('Addresses', groupDigits(r.total)), stat('Prefix', `/${r.prefix}`));
      rows.replaceChildren(
        line('Network (CIDR)', r.cidr), line('Address', r.address), line('Expanded', r.expanded), line('First address', r.first),
        line('Last address', r.last), line('Address count', groupDigits(r.total)), line('Address type', r.type));
      note.hidden = false; note.textContent = 'IPv6 has no broadcast address, so every address in the range can be used.';
      announce(`${r.cidr}`);
    }
    out.replaceChildren(rows, note);
  }
}
