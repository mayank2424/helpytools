/** Microphone access for the live audio tools: asked for only when the user presses Start. */

export interface Mic { stream: MediaStream; ctx: AudioContext; source: MediaStreamAudioSourceNode; stop(): void }

export async function openMic(opts: { raw?: boolean } = {}): Promise<Mic> {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('The microphone is only available on a secure (https) page in a browser that supports it.');
  }
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: opts.raw ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false } : true,
    });
  } catch (e) {
    const name = e instanceof DOMException ? e.name : '';
    if (name === 'NotAllowedError' || name === 'SecurityError') throw new Error('Microphone access was blocked. Allow the microphone for this site in your browser\'s site settings (usually the icon next to the address bar), then press Start again.');
    if (name === 'NotFoundError' || name === 'OverconstrainedError') throw new Error('No microphone was found. Plug one in or check your system sound settings, then press Start again.');
    if (name === 'NotReadableError') throw new Error('The microphone is busy or unavailable. Close other apps using it, then press Start again.');
    throw new Error('The microphone could not be started.');
  }
  const ctx = new AudioContext();
  if (ctx.state === 'suspended') await ctx.resume().catch(() => undefined);
  const source = ctx.createMediaStreamSource(stream);
  return {
    stream, ctx, source,
    stop() { stream.getTracks().forEach((t) => t.stop()); source.disconnect(); void ctx.close().catch(() => undefined); },
  };
}

/** Run `stop` when the page is hidden or left, so live tools never keep the mic or audio running. */
export function stopOnLeave(stop: () => void): () => void {
  const onHide = () => stop();
  window.addEventListener('pagehide', onHide);
  return () => window.removeEventListener('pagehide', onHide);
}
