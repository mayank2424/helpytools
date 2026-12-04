import type { ToolContext } from '../../kit/types';
import { h, field, range, button, select, announce } from '../../kit/dom';
import { liveTool, TEXT_ACCEPT, DOCX_ACCEPT } from '../word-counter/text-ui';
import { chunkText, wordAt, type Chunk } from './logic';

const SAMPLE = `Good morning. Here is your summary for today. The weather will be mild and dry, with a light breeze in the afternoon. You have two meetings, the first at ten o'clock. Remember to bring the printed report.`;

const CSS = `
.ts__read { font: 400 18px/1.8 var(--sans); max-height: 420px; }
.ts__read mark { background: var(--amber); color: #1B1A17; border-radius: 3px; padding: 0 2px; }
.ts__read .ts__sent { background: var(--amber-soft); }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const synth: SpeechSynthesis | undefined = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
  let voices: SpeechSynthesisVoice[] = [];
  let chunks: Chunk[] = [];
  let idx = 0;
  let source = '';
  let playing = false;
  let paused = false;
  let gotBoundary = false;
  let run = 0;

  const voiceSel = select([{ value: '', label: 'Loading voices' }], '');
  const rateOut = h('span', { class: 'mono', 'aria-hidden': 'true' }, '1.0x');
  const pitchOut = h('span', { class: 'mono', 'aria-hidden': 'true' }, '1.0');
  const rate = range(0.5, 2, 0.1, 1, (v) => { rateOut.textContent = `${v.toFixed(1)}x`; rate.setAttribute('aria-valuetext', `${v.toFixed(1)} times`); });
  const pitch = range(0, 2, 0.1, 1, (v) => { pitchOut.textContent = v.toFixed(1); });
  const reader = h('div', { class: 'out ts__read', role: 'region', 'aria-label': 'Text being read', tabindex: '0', hidden: true });
  const speakBtn = button('Speak', () => speak(), '');
  const pauseBtn = button('Pause', () => togglePause(), 'ghost', { disabled: true });
  const stopBtn = button('Stop', () => stop(), 'ghost', { disabled: true });
  const note = h('p', { class: 'notice', hidden: true });

  const tool = liveTool(root, ctx, {
    sample: SAMPLE,
    accept: [...TEXT_ACCEPT, ...DOCX_ACCEPT],
    output: 'none',
    split: false,
    placeholder: 'Paste or type the text to read aloud.',
    compute(text) { if (!playing) speakBtn.disabled = !text.trim() || !synth; return { status: '' }; },
  });

  function loadVoices() {
    if (!synth) return;
    voices = synth.getVoices().slice().sort((a, b) => a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name));
    if (!voices.length) { voiceSel.replaceChildren(h('option', { value: '' }, 'Default voice')); return; }
    const pref = navigator.language || 'en-US';
    const prev = voiceSel.value;
    voiceSel.replaceChildren(...voices.map((v, i) => h('option', { value: String(i) }, `${v.name} (${v.lang})${v.localService ? '' : ', online'}`)));
    const def = voices.findIndex((v) => v.default && v.lang.startsWith(pref.slice(0, 2)));
    const lang = voices.findIndex((v) => v.lang === pref);
    voiceSel.value = prev && Number(prev) < voices.length ? prev : String(def >= 0 ? def : lang >= 0 ? lang : 0);
    note.hidden = true;
  }

  function paintReader(chunk: Chunk | null, word: [number, number] | null) {
    const frag = document.createDocumentFragment();
    if (!chunk) { frag.append(source); reader.replaceChildren(frag); return; }
    const cs = chunk.start;
    const ce = chunk.start + chunk.text.length;
    frag.append(source.slice(0, cs));
    const sent = h('span', { class: 'ts__sent' });
    if (word) {
      const [ws, we] = [cs + word[0], cs + word[1]];
      sent.append(source.slice(cs, ws), h('mark', null, source.slice(ws, we)), source.slice(we, ce));
    } else sent.append(source.slice(cs, ce));
    frag.append(sent, source.slice(ce));
    reader.replaceChildren(frag);
    (reader.querySelector('mark') || sent).scrollIntoView({ block: 'nearest' });
  }

  function speakChunk(myRun: number) {
    if (!synth || myRun !== run) return;
    if (idx >= chunks.length) { finish(); return; }
    const c = chunks[idx];
    const u = new SpeechSynthesisUtterance(c.text);
    const v = voices[Number(voiceSel.value)];
    if (v) { u.voice = v; u.lang = v.lang; }
    u.rate = Number(rate.value);
    u.pitch = Number(pitch.value);
    u.onstart = () => { if (myRun === run) paintReader(c, null); };
    u.onboundary = (e) => {
      if (myRun !== run || e.name === 'sentence') return;
      gotBoundary = true;
      paintReader(c, wordAt(c.text, e.charIndex, (e as SpeechSynthesisEvent & { charLength?: number }).charLength));
    };
    u.onend = () => { if (myRun !== run) return; idx++; speakChunk(myRun); };
    u.onerror = (e) => {
      if (myRun !== run || e.error === 'interrupted' || e.error === 'canceled') return;
      ctx.error(`Your browser could not speak this text (${e.error}). Try another voice.`);
      finish();
    };
    synth.speak(u);
  }

  function speak() {
    if (!synth) return;
    const text = tool.input.value;
    if (!text.trim()) return;
    ctx.error(null);
    synth.cancel();
    run++;
    source = text;
    chunks = chunkText(text);
    idx = 0; playing = true; paused = false; gotBoundary = false;
    reader.hidden = false;
    paintReader(chunks[0] || null, null);
    speakBtn.disabled = true; pauseBtn.disabled = false; stopBtn.disabled = false; pauseBtn.textContent = 'Pause';
    announce('Speaking.');
    speakChunk(run);
  }
  function togglePause() {
    if (!synth || !playing) return;
    if (paused) { synth.resume(); paused = false; pauseBtn.textContent = 'Pause'; announce('Resumed.'); }
    else { synth.pause(); paused = true; pauseBtn.textContent = 'Resume'; announce('Paused.'); }
  }
  function finish() {
    run++;
    playing = false; paused = false;
    speakBtn.disabled = !tool.input.value.trim(); pauseBtn.disabled = true; stopBtn.disabled = true; pauseBtn.textContent = 'Pause';
    paintReader(null, null);
    if (!gotBoundary && chunks.length) { note.hidden = false; note.textContent = 'This voice did not report word positions, so only the sentence was highlighted.'; }
  }
  function stop() { synth?.cancel(); finish(); announce('Stopped.'); }

  const controls = h('div', { class: 'tx__opts' },
    field('Voice', voiceSel),
    h('div', { class: 'field', style: 'min-width:200px' }, h('label', { for: (rate.id = 'ts-rate') }, 'Speed'), h('div', { class: 'row', style: 'flex-wrap:nowrap' }, rate, rateOut)),
    h('div', { class: 'field', style: 'min-width:200px' }, h('label', { for: (pitch.id = 'ts-pitch') }, 'Pitch'), h('div', { class: 'row', style: 'flex-wrap:nowrap' }, pitch, pitchOut)),
  );
  tool.slot.append(h('style', null, CSS), controls, h('div', { class: 'row' }, speakBtn, pauseBtn, stopBtn), reader, note);

  if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
    voiceSel.disabled = true; speakBtn.disabled = true;
    ctx.error('This browser does not support speech synthesis, so it cannot read text aloud. Try a current version of Chrome, Edge, Safari or Firefox.');
    return () => undefined;
  }
  loadVoices();
  synth.addEventListener?.('voiceschanged', loadVoices);
  setTimeout(() => {
    if (!voices.length) { note.hidden = false; note.textContent = 'No voices were reported by your browser yet. Speak will use the default voice; if nothing plays, add a voice in your system\'s speech settings.'; }
  }, 1500);
  tool.refresh();
  window.addEventListener('pagehide', () => synth.cancel());
  return () => synth.cancel();
}
