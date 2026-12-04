/// <reference lib="webworker" />
/**
 * Whisper speech to text with @huggingface/transformers. Everything loads from HelpyTools's own /engines path:
 * the model from /engines/models/onnx-community/whisper-base/ and onnxruntime-web from /engines/ort/.
 * Shared by transcribe-audio and auto-captions.
 */
import { serveModel } from './model-serve';
import { prepareTransformers } from './tf-env';
import { acceptWindow, isSilent, SAMPLE_RATE, WINDOW_S, type RawChunk, type Segment } from './logic';
import { WHISPER_FILES, WHISPER_MODEL } from './whisper-files';

export interface WhisperIn { pcm: Float32Array; language: string | null }
export interface WhisperOut { segments: Segment[]; language: string | null }

type Asr = (audio: Float32Array, opts: Record<string, unknown>) => Promise<{ text: string; chunks?: RawChunk[] }>;
let asr: Asr | null = null;
type Tf = typeof import('@huggingface/transformers');
let Tensor: Tf['Tensor'] | null = null;

interface AsrParts {
  processor(a: Float32Array): Promise<{ input_features: unknown }>;
  model: ((inputs: Record<string, unknown>) => Promise<{ logits: { data: Float32Array; dims: number[] } }>) & { generation_config: { lang_to_id: Record<string, number>; decoder_start_token_id: number } };
}

/** Whisper's own language guess: one decoder step after <|startoftranscript|>, best of the language tokens. */
async function detectLanguage(audio: Float32Array): Promise<string | null> {
  const p = asr as unknown as AsrParts;
  const { input_features } = await p.processor(audio);
  const gc = p.model.generation_config;
  const ids = new Tensor!('int64', BigInt64Array.from([BigInt(gc.decoder_start_token_id)]), [1, 1]);
  const out = await p.model({ input_features, decoder_input_ids: ids });
  const { data, dims } = out.logits;
  const vocab = dims[dims.length - 1];
  const base = data.length - vocab;
  let best: string | null = null;
  let bestScore = -Infinity;
  for (const [tok, id] of Object.entries(gc.lang_to_id)) {
    const v = data[base + id];
    if (v > bestScore) { bestScore = v; best = tok.replace(/[<|>]/g, ''); }
  }
  return best;
}

serveModel<WhisperIn, WhisperOut>({
  async load(progress) {
    const { tf, release } = await prepareTransformers(WHISPER_FILES, progress, 'Downloading Whisper');
    progress(1, 'Starting Whisper');
    Tensor = tf.Tensor;
    asr = (await tf.pipeline('automatic-speech-recognition', WHISPER_MODEL, { dtype: 'q8', device: 'wasm' })) as unknown as Asr;
    release();
    progress(1, 'Whisper is ready');
  },
  async run({ pcm, language: chosen }, progress, partial) {
    if (!asr) throw new Error('Whisper did not load.');
    let language = chosen;
    const total = pcm.length / SAMPLE_RATE;
    const all: Segment[] = [];
    let start = 0;
    while (start < total - 0.2) {
      const len = Math.min(WINDOW_S, total - start);
      const from = Math.floor(start * SAMPLE_RATE);
      const to = Math.min(pcm.length, Math.floor((start + len) * SAMPLE_RATE));
      const isLast = start + len >= total - 0.01;
      progress(start / total, 'Listening');
      if (isSilent(pcm, from, to)) { start += len; continue; }
      if (!language) { progress(start / total, 'Detecting the language'); language = await detectLanguage(pcm.subarray(from, to)); }
      const out = await asr(pcm.subarray(from, to), {
        return_timestamps: true,
        task: 'transcribe',
        ...(language ? { language } : {}),
      });
      const chunks = out.chunks && out.chunks.length ? out.chunks : out.text.trim() ? [{ text: out.text, timestamp: [0, len] as [number, number] }] : [];
      const { segments, next } = acceptWindow(start, len, chunks, isLast);
      all.push(...segments);
      if (segments.length) partial(segments);
      start = next > start ? next : start + len;
    }
    progress(1, 'Done');
    return { segments: all, language };
  },
});
