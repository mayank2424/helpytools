/** Pure helpers shared by the audio tools: output formats, rates, time parsing. */
import { extOf } from '../../kit/files';

export type OutFormat = 'mp3' | 'wav' | 'm4a' | 'ogg' | 'flac' | 'm4r';

export interface FormatInfo { id: OutFormat; label: string; ext: string; mime: string; lossy: boolean; codec: string }

export const FORMATS: Record<OutFormat, FormatInfo> = {
  mp3: { id: 'mp3', label: 'MP3', ext: 'mp3', mime: 'audio/mpeg', lossy: true, codec: 'MP3 (LAME)' },
  m4a: { id: 'm4a', label: 'M4A (AAC)', ext: 'm4a', mime: 'audio/mp4', lossy: true, codec: 'AAC' },
  ogg: { id: 'ogg', label: 'OGG (Opus)', ext: 'ogg', mime: 'audio/ogg', lossy: true, codec: 'Opus' },
  wav: { id: 'wav', label: 'WAV', ext: 'wav', mime: 'audio/wav', lossy: false, codec: 'PCM 16-bit' },
  flac: { id: 'flac', label: 'FLAC', ext: 'flac', mime: 'audio/flac', lossy: false, codec: 'FLAC 16-bit' },
  m4r: { id: 'm4r', label: 'iPhone ringtone (M4R)', ext: 'm4r', mime: 'audio/mp4', lossy: true, codec: 'AAC' },
};

/** Lists every audio extension the tools accept. */
export const AUDIO_ACCEPT = ['audio/*', '.mp3', '.wav', '.m4a', '.m4r', '.aac', '.ogg', '.oga', '.opus', '.flac', '.aiff', '.aif', '.webm', '.weba', '.caf'];
export const AUDIO_OUTPUTS = ['audio/mpeg', 'audio/wav', 'audio/mp4', 'audio/ogg', 'audio/flac'];

export const DEFAULT_BITRATE: Record<OutFormat, number> = { mp3: 192000, m4a: 192000, m4r: 192000, ogg: 128000, wav: 0, flac: 0 };

const MP3_RATES = [8000, 11025, 12000, 16000, 22050, 24000, 32000, 44100, 48000];

/** The sample rate an encoder will accept closest to the wanted one. */
export function pickOutputRate(format: OutFormat, want: number): number {
  if (format === 'ogg') return 48000; // Opus always runs at 48 kHz inside.
  if (format === 'wav' || format === 'flac') return Math.min(655350, Math.max(1000, Math.round(want)));
  if (format === 'mp3') {
    if (MP3_RATES.includes(want)) return want;
    if (want > 48000) return 48000;
    return MP3_RATES.reduce((best, r) => (r >= want && (best < want || r < best) ? r : best), 48000);
  }
  // AAC: common rates; anything above 48 kHz comes down to 48 kHz.
  if (want > 48000) return 48000;
  return [8000, 11025, 16000, 22050, 24000, 32000, 44100, 48000].includes(want) ? want : 44100;
}

/** "same" maps the input's own format to an output we can write; otherwise returns the chosen format. */
export function planOutput(name: string, choice: OutFormat | 'same', available: Partial<Record<OutFormat, boolean>>): OutFormat {
  if (choice !== 'same') return choice;
  const ext = extOf(name);
  const map: Record<string, OutFormat> = { mp3: 'mp3', wav: 'wav', flac: 'flac', m4a: 'm4a', aac: 'm4a', m4r: 'm4r', ogg: 'ogg', oga: 'ogg', opus: 'ogg', webm: 'ogg', weba: 'ogg' };
  const want = map[ext] || 'wav';
  const need = want === 'm4r' ? 'm4a' : want;
  if (available[need] === false) return 'mp3';
  return want;
}

/** Parse "75.5", "1:15.5" or "1:02:03.25" to seconds. Null when invalid. */
export function parseTime(s: string): number | null {
  const t = s.trim();
  if (!/^\d+(:\d{1,2}){0,2}(\.\d+)?$/.test(t)) return null;
  const parts = t.split(':');
  let sec = 0;
  for (let i = 0; i < parts.length; i++) {
    const v = Number(parts[i]);
    if (i > 0 && v >= 60) return null;
    sec = sec * 60 + v;
  }
  return Number.isFinite(sec) ? sec : null;
}

/** Seconds to "m:ss.mmm" or "h:mm:ss.mmm". */
export function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const ms = Math.round(sec * 1000);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const r = ms % 1000;
  const tail = `${String(s).padStart(2, '0')}.${String(r).padStart(3, '0')}`;
  return h ? `${h}:${String(m).padStart(2, '0')}:${tail}` : `${m}:${tail}`;
}

/** "44.1 kHz", "48 kHz". */
export const formatRate = (hz: number) => `${Number((hz / 1000).toFixed(2))} kHz`;
export const channelLabel = (n: number) => (n === 1 ? 'mono' : n === 2 ? 'stereo' : `${n} channels`);
