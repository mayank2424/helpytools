import type { ToolContext } from '../../kit/types';
import { h, button, announce } from '../../kit/dom';
import { chimeWav, outputs, type Side, type Out } from './logic';

const CSS = `
.wo .wo-outs{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.wo .wo-out{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 12px;padding:10px 12px;border:1px solid var(--rule);border-radius:8px;background:var(--card)}
.wo .wo-out b{font-weight:600}
.wo .wo-tag{font:500 11px/1 var(--mono);text-transform:uppercase;letter-spacing:.06em;color:var(--amber-text);margin-left:8px}
.wo .wo-fixes{margin:0;padding-left:22px;display:flex;flex-direction:column;gap:10px}
.wo .wo-fixes li{line-height:1.55}
.wo code{font-size:13px;padding:1px 5px;border-radius:4px;background:var(--paper-2)}
`;

type SinkAudio = HTMLAudioElement & { setSinkId?(id: string): Promise<void> };
const canPick = typeof HTMLMediaElement !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const urls: Partial<Record<Side, string>> = {};
  const audio = new Audio() as SinkAudio;
  const heard = h('p', { class: 'muted', 'aria-live': 'polite', 'data-played': '' });
  const outsList = h('ul', { class: 'wo-outs', 'aria-label': 'Sound outputs' });

  const url = (side: Side) => (urls[side] ||= URL.createObjectURL(new Blob([chimeWav(side)], { type: 'audio/wav' })));

  async function play(side: Side, out?: Out) {
    ctx.error(null);
    try {
      if (audio.setSinkId) await audio.setSinkId(out ? out.id : '');
      audio.src = url(side);
      audio.currentTime = 0;
      await audio.play();
      const where = out ? out.name : 'the current output';
      heard.textContent = `Playing on the ${side === 'both' ? 'left and right' : side} ${side === 'both' ? 'sides' : 'side'} of ${where}.`;
    } catch {
      ctx.error(out ? `${out.name} could not play the sound. It may be disconnected or asleep.` : 'The browser blocked the sound. Click the button again.');
    }
  }

  async function find() {
    ctx.error(null);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach((t) => t.stop());
    } catch {
      ctx.error('Without microphone access the browser hides device names. The list below may show unnamed outputs.');
    }
    const list = outputs(await navigator.mediaDevices.enumerateDevices());
    if (!list.length) { outsList.replaceChildren(h('li', { class: 'muted' }, 'No outputs were listed by this browser.')); return; }
    outsList.replaceChildren(...list.map((o) => h('li', { class: 'wo-out' },
      h('span', null, h('b', null, o.name), o.isDefault ? h('span', { class: 'wo-tag' }, 'Mac output now') : null),
      button('Play here', () => play('both', o), 'ghost', { class: 'btn--sm', 'aria-label': `Play the test sound on ${o.name}` }))));
    announce(`${list.length} ${list.length === 1 ? 'output' : 'outputs'} found. Play the sound on each to find the right one.`);
  }

  const fixes = h('ol', { class: 'wo-fixes' },
    h('li', null, h('b', null, 'Pick the output. '), 'Open Control Center (or the Sound icon in the menu bar) and choose where sound should go. The same list is in System Settings, Sound, Output, along with Output volume and Mute.'),
    h('li', null, h('b', null, 'Check the app. '), 'Zoom, Teams, Slack, Discord and many games have their own speaker setting that ignores the Mac choice. Set it there too, or to "Same as system".'),
    h('li', null, h('b', null, 'Stop AirPods jumping. '), 'If AirPods switch to your phone or another Mac, open System Settings, choose your AirPods, and set Connect to This Mac to When Last Connected to This Mac.'),
    h('li', null, h('b', null, 'Watch for monitors. '), 'A monitor or TV connected over HDMI, DisplayPort or USB-C can have speakers of its own and take over the output when you plug it in. Choose your speakers again in step 1.'),
    h('li', null, h('b', null, 'See every device. '), 'Audio MIDI Setup (in Applications, Utilities) lists every sound device. Control-click one and choose Use This Device for Sound Output.'),
    h('li', null, h('b', null, 'Last resort. '), 'In Terminal, ', h('code', null, 'sudo killall coreaudiod'), ' restarts the Mac sound system; it starts again by itself after a second. A restart of the Mac does the same.'));

  root.classList.add('wo');
  root.append(h('style', null, CSS), h('div', { class: 'stack' },
    h('div', { class: 'panel stack' },
      h('p', { class: 'label' }, 'Step 1: where is the sound going?'),
      h('div', { class: 'row' }, button('Left', () => play('left'), 'ghost', { 'data-side': 'left' }), button('Both', () => play('both'), '', { 'data-side': 'both' }), button('Right', () => play('right'), 'ghost', { 'data-side': 'right' })),
      heard),
    h('div', { class: 'panel stack' },
      h('p', { class: 'label' }, 'Step 2: try each output'),
      canPick
        ? h('div', { class: 'stack' }, h('p', { class: 'muted' }, 'Lists the outputs the browser can see. It briefly asks for the microphone only to read device names; nothing is recorded.'), h('div', { class: 'row' }, button('Find my outputs', () => find(), 'amber', { 'data-find': '' })), outsList)
        : h('p', { class: 'notice' }, 'This browser cannot send a page’s sound to a chosen device, so the test in step 1 plays on the current Mac output. Chrome or Edge can play it on each device in turn.')),
    h('h3', { style: 'font-size:17px' }, 'Fixes, most likely first'), fixes));
  return () => { audio.pause(); Object.values(urls).forEach((u) => u && URL.revokeObjectURL(u)); };
}
