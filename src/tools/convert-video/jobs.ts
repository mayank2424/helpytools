/** Message types shared by the video tools' pages and media-worker.ts. Types only. */
import type { Cue, SubStyle } from '../burn-subtitles/logic';
import type { Segment } from './logic';

export type OutKind = 'mp4' | 'webm' | 'mov' | 'mkv' | 'm4a' | 'mp3' | 'wav' | 'same';
export type VCodec = 'avc' | 'hevc' | 'vp9' | 'av1' | 'vp8';
export type ACodec = 'aac' | 'opus' | 'mp3' | 'pcm-s16';
export type Level = 'very-low' | 'low' | 'medium' | 'high' | 'very-high';

export interface VideoOpts {
  discard?: boolean;
  codec?: VCodec;
  quality?: Level;
  bitrate?: number;
  width?: number;
  height?: number;
  frameRate?: number;
  rotate?: 0 | 90 | 180 | 270;
  flip?: boolean;
  crop?: { left: number; top: number; width: number; height: number };
  forceTranscode?: boolean;
  /** Use the container's rotation flag instead of re-encoding when possible (default true). */
  allowMetadata?: boolean;
}

export interface AudioOpts {
  discard?: boolean;
  codec?: ACodec;
  bitrate?: number;
  forceTranscode?: boolean;
  numberOfChannels?: number;
  sampleRate?: number;
}

export interface ConvertJob {
  kind: 'convert';
  file: File;
  out: OutKind;
  /** Added to the output file name, e.g. "-720p". */
  suffix?: string;
  video?: VideoOpts;
  audio?: AudioOpts;
  trim?: { start?: number; end?: number };
  /** Re-encode at trim points for frame-accurate cuts instead of snapping to key frames. */
  exact?: boolean;
  /** Keep only these input-time ranges, joined end to end (re-encodes). */
  keep?: Segment[];
  speed?: { factor: number; audio: 'keep-pitch' | 'pitch' | 'drop'; maxFps: number };
  subtitles?: { cues: Cue[]; style: SubStyle };
  /** For target-size compression: try again with a lower bitrate if the first pass overshoots. */
  targetBytes?: number;
}

export interface ProbeJob { kind: 'probe'; file: File; deep?: boolean }
export interface FramesJob { kind: 'frames'; file: File; times: number[]; format: 'png' | 'jpeg' | 'webp'; quality?: number; width?: number; sheet?: { columns: number; thumbWidth: number; labels: boolean } }
export interface GifJob { kind: 'gif'; file: File; start: number; end: number; fps: number; width: number; loop: number; format: 'gif' | 'webp'; colors: number; estimateOnly?: boolean }
export interface MergeJob { kind: 'merge'; files: File[]; name: string; out: 'mp4' | 'webm'; width?: number; height?: number; videoCodec: VCodec; audioCodec: ACodec | null; quality: Level; mode: 'auto' | 'encode' }
export interface GifToVideoJob { kind: 'gif2video'; file: File; out: 'mp4' | 'webm'; videoCodec: VCodec; repeat: number; background: string; quality: Level }
export interface PcmJob { kind: 'pcm16k'; file: File }
export interface PcmResult { pcm: Float32Array; duration: number }
export interface RemuxJob { kind: 'remux'; file: File; name: string }
export interface WebpProbeJob { kind: 'webp-support' }

export type MediaJob = ConvertJob | ProbeJob | FramesJob | GifJob | MergeJob | GifToVideoJob | PcmJob | RemuxJob | WebpProbeJob;

export interface TrackInfo {
  id: number;
  type: 'video' | 'audio' | 'subtitle';
  codec: string | null;
  codecString: string | null;
  internalCodec: string | null;
  language: string;
  name: string | null;
  duration: number | null;
  bitrate: number | null;
  packets: number | null;
  video?: {
    codedWidth: number; codedHeight: number; displayWidth: number; displayHeight: number;
    rotation: number; flip: boolean; pixelAspect: string; fps: number | null; constantFps: boolean | null;
    hdr: boolean; alpha: boolean; primaries: string | null; transfer: string | null; matrix: string | null; fullRange: boolean | null;
  };
  audio?: { sampleRate: number; channels: number };
}

export interface MediaInfo {
  name: string;
  size: number;
  container: string;
  mime: string;
  duration: number;
  bitrate: number | null;
  tracks: TrackInfo[];
  tags: Record<string, string>;
  /** Shortcuts for statements. */
  width: number;
  height: number;
  vcodec: string | null;
  acodec: string | null;
  fps: number | null;
}

export interface OutputFile { blob: Blob; name: string; mime: string }

export interface JobResult {
  files: OutputFile[];
  /** Probe of the (first) output, when it is a media file. */
  info: MediaInfo | null;
  /** Probe of the input. */
  input: MediaInfo | null;
  video: 'copied' | 're-encoded' | 'rotation flag' | 'none';
  audio: 'copied' | 're-encoded' | 'none';
  notes: string[];
  extra?: Record<string, number | string | boolean | null>;
}
