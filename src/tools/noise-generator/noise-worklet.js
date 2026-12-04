// Noise generators for HelpyTools's noise generator. This file is both an AudioWorklet module (it registers the
// processor when loaded with audioWorklet.addModule) and a plain module the page and tests import.

/** Returns a function that yields the next sample of white, pink or brown noise, roughly within -1..1. */
export function makeGenerator(color, random = Math.random) {
  if (color === 'pink') {
    // Paul Kellet's refined pink filter: -3 dB per octave, within about 0.05 dB above 9 Hz at 44.1 kHz.
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    return () => {
      const w = random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      const out = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
      return out;
    };
  }
  if (color === 'brown') {
    // Brown (red) noise: leaky integration of white noise, -6 dB per octave.
    let last = 0;
    return () => {
      const w = random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      return last * 3.5;
    };
  }
  return () => random() * 2 - 1;
}

if (typeof registerProcessor === 'function') {
  class NoiseProcessor extends AudioWorkletProcessor {
    constructor() {
      super();
      this.color = 'white';
      this.gens = [makeGenerator('white'), makeGenerator('white')];
      this.port.onmessage = (e) => {
        if (e.data && e.data.color) { this.color = e.data.color; this.gens = [makeGenerator(this.color), makeGenerator(this.color)]; }
      };
    }
    process(_inputs, outputs) {
      const out = outputs[0];
      for (let c = 0; c < out.length; c++) {
        const g = this.gens[c % 2];
        const ch = out[c];
        for (let i = 0; i < ch.length; i++) ch[i] = g();
      }
      return true;
    }
  }
  registerProcessor('helpytools-noise', NoiseProcessor);
}
