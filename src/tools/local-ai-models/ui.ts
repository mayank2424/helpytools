import type { ToolContext } from '../../kit/types';
import { h, field, input, select, announce, debounce } from '../../kit/dom';
import { css, cmdBlock, sources, prose, p, code, CLEANER_LINE } from '../diskdebt/mackit';
import { QUANTS, estimate, checkInput, fmtGB, GIB, type FitInput } from './logic';

const CSS = `
.lm-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: 14px; }
.lm-card { display: flex; flex-direction: column; gap: 10px; padding: 18px; background: var(--card); border: 1px solid var(--rule); border-radius: var(--radius); min-width: 0; }
.lm-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr)); gap: 14px; }
.lm-verdict { display: flex; flex-direction: column; gap: 8px; }
.lm-v { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 6px 16px; padding: 12px 14px; border-radius: 8px; border: 1px solid var(--rule); background: var(--paper-2); }
.lm-v b { font: 600 15px/1.3 var(--sans); }
.lm-v span { font: 500 14px/1.3 var(--mono); }
.lm-v.is-ok { background: var(--ok-soft); border-color: transparent; color: var(--ok); }
.lm-v.is-no { background: var(--err-soft); border-color: transparent; color: var(--err); }
.lm-formula { font: 400 13.5px/1.7 var(--mono); color: var(--ink-2); background: var(--paper-2); border: 1px solid var(--rule); border-radius: 8px; padding: 12px 14px; white-space: pre-wrap; word-break: break-word; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const where = h('div', { class: 'lm-cards' },
    h('section', { class: 'lm-card', 'aria-labelledby': 'lm-o' },
      h('h2', { class: 'mk-h3', id: 'lm-o' }, 'Ollama'),
      prose(p('Models live in ', code('~/.ollama/models'), '. Setting the ', code('OLLAMA_MODELS'), ' environment variable moves them; on a Mac, Ollama\'s docs set it with launchctl.'), p(code('ollama list'), ' shows each model and its size; ', code('ollama rm'), ' followed by a model name removes one.')),
      cmdBlock('du -sh "${OLLAMA_MODELS:-$HOME/.ollama/models}"', 'Measure')),
    h('section', { class: 'lm-card', 'aria-labelledby': 'lm-l' },
      h('h2', { class: 'mk-h3', id: 'lm-l' }, 'LM Studio'),
      prose(p('Models live in ', code('~/.lmstudio/models'), ', one folder per publisher and model. You can change the folder in the My Models tab.'), p('Older installs can still use ', code('~/.cache/lm-studio'), ', which LM Studio itself checks first, so the command measures both.')),
      cmdBlock('du -sh "$HOME/.lmstudio/models" "$HOME/.cache/lm-studio/models" 2>/dev/null', 'Measure')),
    h('section', { class: 'lm-card', 'aria-labelledby': 'lm-h' },
      h('h2', { class: 'mk-h3', id: 'lm-h' }, 'Hugging Face'),
      prose(p('Downloads from transformers, diffusers and the hf command go to ', code('~/.cache/huggingface/hub'), '. ', code('HF_HOME'), ' or ', code('HF_HUB_CACHE'), ' move it.'), p(code('hf cache ls'), ' lists what is cached and ', code('hf cache rm'), ' removes a model (it has a ', code('--dry-run'), ' option).')),
      cmdBlock('du -sh "${HF_HUB_CACHE:-${HF_HOME:-$HOME/.cache/huggingface}/hub}"', 'Measure')),
  );

  // Will it fit.
  const num = (v: string, attrs: Record<string, string> = {}) => input({ type: 'number', inputmode: 'decimal', value: v, min: '0', ...attrs });
  const params = num('8', { step: 'any' });
  const quant = select([...QUANTS.map((q) => ({ value: q.id, label: `${q.label}, ${q.bits} bits` })), { value: 'custom', label: 'Custom bits per weight' }], 'q4_k');
  const bits = num('4.5', { step: 'any' });
  const context = num('8192', { step: '1' });
  const layers = num('32', { step: '1' });
  const kvHeads = num('8', { step: '1' });
  const headDim = num('128', { step: '1' });
  const kvPrec = select([{ value: '2', label: '16-bit (default)' }, { value: '1', label: '8-bit' }], '2');
  const ram = num('16', { step: 'any' });
  const reserve = num('4', { step: 'any' });
  const disk = num('100', { step: 'any' });
  const bitsField = field('Bits per weight', bits);
  bitsField.hidden = true;
  quant.addEventListener('change', () => { const q = QUANTS.find((x) => x.id === quant.value); bitsField.hidden = !!q; if (q) bits.value = String(q.bits); update(); });

  const verdict = h('div', { class: 'lm-verdict', 'aria-live': 'polite' });
  const formula = h('pre', { class: 'lm-formula', 'aria-label': 'Formula with your numbers' });
  const calc = h('section', { class: 'panel stack', 'aria-labelledby': 'lm-fit' },
    h('h2', { class: 'mk-h2', id: 'lm-fit' }, 'Will it fit?'),
    h('p', { class: 'muted', style: 'max-width:68ch' }, 'An estimate from the model\'s size, its quantisation and the context you plan to use. Real apps add their own overhead and the GPU may not get all of your memory, so treat a narrow fit as a no.'),
    h('div', { class: 'lm-form' },
      field('Parameters (billions)', params, 'For example 8 for an 8B model.'),
      field('Quantisation', quant), bitsField,
      field('Context length (tokens)', context),
      field('Layers', layers, 'From the model card or config.json.'),
      field('KV heads', kvHeads, 'num_key_value_heads in config.json.'),
      field('Head size', headDim, 'Usually 128.'),
      field('KV cache precision', kvPrec),
      field('Mac memory (GB)', ram),
      field('Keep free for macOS and apps (GB)', reserve, 'Your choice.'),
      field('Free disk space (GB)', disk)),
    h('p', { class: 'muted', style: 'font-size:13px' }, 'Defaults match Llama 3.1 8B: 32 layers, 8 KV heads, head size 128.'),
    verdict, formula);

  const update = debounce(() => {
    const q = QUANTS.find((x) => x.id === quant.value);
    const i: FitInput = {
      paramsB: Number(params.value), bits: q ? q.bits : Number(bits.value), context: Number(context.value), layers: Number(layers.value),
      kvHeads: Number(kvHeads.value), headDim: Number(headDim.value), kvBytes: Number(kvPrec.value), ramGB: Number(ram.value),
      reserveGB: Number(reserve.value), diskFreeGB: Number(disk.value),
    };
    const bad = [params, context, layers, kvHeads, headDim, ram, reserve, disk, bits].some((x) => x.value.trim() === '') ? 'Fill in every number to get an estimate.' : checkInput(i);
    if (bad) { ctx.error(bad); verdict.replaceChildren(); formula.textContent = ''; return; }
    ctx.error(null);
    const r = estimate(i);
    const v = (ok: boolean, title: string, detail: string) => h('div', { class: `lm-v ${ok ? 'is-ok' : 'is-no'}` }, h('b', null, title), h('span', null, detail));
    verdict.replaceChildren(
      h('div', { class: 'lm-v' }, h('b', null, 'Download size'), h('span', { 'data-weights': '' }, `about ${fmtGB(r.weightsBytes)}`)),
      h('div', { class: 'lm-v' }, h('b', null, 'Memory while running'), h('span', { 'data-memory': '' }, `about ${fmtGB(r.memoryBytes, GIB)} (weights ${fmtGB(r.weightsBytes, GIB)} + context ${fmtGB(r.kvBytes, GIB)})`)),
      v(r.fitsMemory, r.fitsMemory ? 'Fits in memory' : 'Too big for memory', `${fmtGB(r.memoryBytes, GIB)} of ${fmtGB(r.memoryBudgetBytes, GIB)} available`),
      v(r.fitsDisk, r.fitsDisk ? 'Fits on disk' : 'Not enough disk', `${fmtGB(r.weightsBytes)} of ${fmtGB(r.diskFreeBytes)} free`),
    );
    const b = q ? q.bits : i.bits;
    formula.textContent = [
      `weights = parameters x bits / 8`,
      `        = ${i.paramsB}e9 x ${b} / 8 = ${fmtGB(r.weightsBytes)}`,
      `context = 2 (K and V) x layers x tokens x KV heads x head size x bytes`,
      `        = 2 x ${i.layers} x ${i.context} x ${i.kvHeads} x ${i.headDim} x ${i.kvBytes} = ${fmtGB(r.kvBytes, GIB)}`,
      `memory  = weights + context = ${fmtGB(r.memoryBytes, GIB)}`,
      `budget  = Mac memory - kept free = ${i.ramGB} - ${i.reserveGB} = ${fmtGB(r.memoryBudgetBytes, GIB)}`,
      '',
      'Disk sizes in GB of 1,000,000,000 bytes (as Finder counts). Memory in GB of 1,073,741,824 bytes (as Macs count RAM).',
      'K-quant _M and _S files keep some tensors at higher precision, so they run a little larger than this.',
    ].join('\n');
    announce(`${r.fitsMemory ? 'Fits' : 'Does not fit'} in memory. ${r.fitsDisk ? 'Fits' : 'Does not fit'} on disk.`);
  }, 150);
  [params, bits, context, layers, kvHeads, headDim, ram, reserve, disk].forEach((x) => x.addEventListener('input', update));
  kvPrec.addEventListener('change', update);

  root.append(css('local-ai-models', CSS),
    h('section', { class: 'stack', 'aria-labelledby': 'lm-where' },
      h('h2', { class: 'mk-h2', id: 'lm-where' }, 'Where your models are'),
      h('p', { class: 'muted', style: 'max-width:68ch' }, 'Each app keeps its own copy, so the same model downloaded in two apps takes the space twice. Measure all three at once:'),
      cmdBlock('du -sh "${OLLAMA_MODELS:-$HOME/.ollama/models}" "$HOME/.lmstudio/models" "$HOME/.cache/lm-studio/models" "${HF_HUB_CACHE:-${HF_HOME:-$HOME/.cache/huggingface}/hub}" 2>/dev/null', 'All three'),
      where),
    calc,
    h('p', { class: 'notice' }, CLEANER_LINE),
    sources([
      { label: 'Ollama FAQ: where models are stored, OLLAMA_MODELS', href: 'https://docs.ollama.com/faq' },
      { label: 'LM Studio: import models (folder structure)', href: 'https://lmstudio.ai/docs/app/advanced/import-model' },
      { label: 'LM Studio: download a model (changing the models folder)', href: 'https://lmstudio.ai/docs/app/basics/download-model' },
      { label: 'LM Studio SDK: how it finds its home folder', href: 'https://lmstudio.ai/lmstudio/js-code-sandbox/files/src/findLMStudioHome.ts' },
      { label: 'Hugging Face: manage the cache (hf cache ls, rm)', href: 'https://huggingface.co/docs/huggingface_hub/guides/manage-cache' },
      { label: 'Hugging Face: environment variables (HF_HOME, HF_HUB_CACHE)', href: 'https://huggingface.co/docs/huggingface_hub/package_reference/environment_variables' },
      { label: 'llama.cpp ggml-common.h: quantisation block layouts', href: 'https://github.com/ggml-org/llama.cpp/blob/master/ggml/src/ggml-common.h' },
      { label: 'Llama 3.1 8B config (layers, KV heads)', href: 'https://huggingface.co/meta-llama/Llama-3.1-8B/blob/main/config.json' },
    ]),
  );
  update();
}
