/** Message types between the audio tools and the shared audio worker. */
import type { Pcm, FadeCurve } from './dsp';
import type { OutFormat } from './logic';

export interface AudioSource { file?: File; pcm?: Pcm; start?: number; end?: number }

export type Op =
  | { op: 'slice'; start: number; end: number }
  | { op: 'cut'; start: number; end: number }
  | { op: 'fade'; in: number; out: number; curve: FadeCurve }
  | { op: 'gain'; db: number }
  | { op: 'normalize'; mode: 'peak' | 'loudness'; target: number; ceiling?: number }
  | { op: 'reverse' }
  | { op: 'channels'; n: number }
  | { op: 'resample'; rate: number }
  | { op: 'speed'; speed: number; preservePitch: boolean; semitones: number }
  | { op: 'concat'; gap: number; crossfade: number };

export interface OutputSpec { format: OutFormat; bitrate?: number; sampleRate?: number; channels?: number }

export type AudioJob =
  | { kind: 'peaks'; source: AudioSource }
  | { kind: 'decode'; source: AudioSource }
  | { kind: 'analyze'; sources: AudioSource[] }
  | { kind: 'convert'; source: AudioSource; output: OutputSpec }
  | { kind: 'process'; sources: AudioSource[]; ops: Op[]; output: OutputSpec; measure?: boolean };

export interface Measure { peakDb: number; lufs: number; duration: number; sampleRate: number; channels: number }

export interface EncodeResult { bytes: Uint8Array; sampleRate: number; channels: number; bitrate: number; duration: number }

export interface ProcessResult extends EncodeResult {
  notes: string[];
  before?: Measure;
  after?: Measure;
  /** Samples above full scale in the processed audio (they clip in integer formats). */
  clipped: number;
  inputDurations: number[];
}
