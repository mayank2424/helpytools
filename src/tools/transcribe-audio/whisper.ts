/**
 * Page side of Whisper, shared by transcribe-audio and auto-captions: the engine gate, decoding any audio or video
 * file to 16 kHz mono, and running the model worker with progress, partial results and cancel.
 */
import { engineGate, type EngineGate } from '../../kit/engine';
import { runMedia } from '../convert-video/common';
import type { PcmResult } from '../convert-video/jobs';
import { decodeOnPage } from '../convert-audio/client';
import { isAbort } from '../../kit/job';
import { ModelWorker } from './model-client';
import { SAMPLE_RATE, type Segment } from './logic';
import { WHISPER_MB, WHISPER_NAME } from './whisper-files';
import type { WhisperIn, WhisperOut } from './worker';

export { WHISPER_MB, WHISPER_NAME };

const model = new ModelWorker<WhisperIn, WhisperOut>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }));

export function whisperGate(): EngineGate {
  return engineGate(WHISPER_NAME, WHISPER_MB, (onProgress) => model.load(onProgress));
}

/** Decode the sound of an audio or video file to 16 kHz mono samples. */
export async function decodePcm(file: File, opts: { signal?: AbortSignal; onProgress?(p: number, label?: string): void } = {}): Promise<PcmResult> {
  try {
    return await runMedia<PcmResult>({ kind: 'pcm16k', file }, opts);
  } catch (e) {
    if (isAbort(e)) throw e;
    const msg = e instanceof Error ? e.message : String(e);
    if (/no sound track/.test(msg)) throw new Error(`${file.name} has no sound, so there is nothing to transcribe.`);
    // The worker could not read it (for example MP3 in a browser without that WebCodecs decoder): try Web Audio.
    const pcm = await decodeOnPage(file, SAMPLE_RATE);
    const ch = pcm.channels;
    if (!ch.length || !ch[0].length) throw new Error(`${file.name} has no sound, so there is nothing to transcribe.`);
    const mono = ch.length === 1 ? ch[0] : ch[0].map((v, i) => ch.reduce((n, c) => n + c[i], 0) / ch.length);
    return { pcm: mono, duration: mono.length / SAMPLE_RATE };
  }
}

export async function transcribe(pcm: Float32Array, language: string | null, opts: { signal?: AbortSignal; onProgress?(p: number, label?: string): void; onSegments?(s: Segment[]): void }): Promise<WhisperOut> {
  const r = await model.run({ pcm, language }, {
    signal: opts.signal,
    onProgress: opts.onProgress,
    onPartial: (d) => opts.onSegments?.(d as Segment[]),
    transfer: [pcm.buffer],
  });
  return r;
}

/** "en" to "English" (falls back to the code). */
export function languageName(code: string | null): string {
  if (!code) return 'Unknown';
  try { return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) || code; } catch { return code; }
}
