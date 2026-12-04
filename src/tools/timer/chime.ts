/**
 * A soft three-note chime made with Web Audio, so no sound file is needed.
 * Browsers only allow sound after a user gesture, so call `prime()` from a click (Start),
 * then `play()` later when the time is up.
 */
type Ctor = typeof AudioContext;

export function audioSupported(): boolean {
  return typeof window !== 'undefined' && !!(window.AudioContext || (window as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext);
}

export function createChime() {
  let ctx: AudioContext | null = null;
  const get = (): AudioContext | null => {
    if (ctx) return ctx;
    const C = window.AudioContext || (window as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext;
    if (!C) return null;
    try { ctx = new C(); } catch { ctx = null; }
    return ctx;
  };
  return {
    /** Create and unlock the audio context inside a user gesture. */
    prime(): void {
      const c = get();
      if (c && c.state === 'suspended') c.resume().catch(() => undefined);
    },
    /** Play the chime `times` times. Quietly does nothing where audio is unavailable. */
    play(times = 3): void {
      const c = get();
      if (!c) return;
      try {
        if (c.state === 'suspended') c.resume().catch(() => undefined);
        const notes = [880, 1108.73, 1318.51];
        const t0 = c.currentTime + 0.05;
        for (let r = 0; r < times; r++) {
          notes.forEach((f, i) => {
            const at = t0 + r * 1.1 + i * 0.16;
            const osc = c.createOscillator();
            const gain = c.createGain();
            osc.type = 'sine';
            osc.frequency.value = f;
            gain.gain.setValueAtTime(0.0001, at);
            gain.gain.exponentialRampToValueAtTime(0.25, at + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.7);
            osc.connect(gain).connect(c.destination);
            osc.start(at);
            osc.stop(at + 0.75);
          });
        }
      } catch { /* sound is a nicety; never break the timer */ }
    },
    close(): void { ctx?.close().catch(() => undefined); ctx = null; },
  };
}
