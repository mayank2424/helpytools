import { describe, it, expect } from 'vitest';
import { estimate, checkInput, fmtGB, QUANTS, GIB, type FitInput } from './logic';

const base: FitInput = { paramsB: 8, bits: 4.5, context: 8192, layers: 32, kvHeads: 8, headDim: 128, kvBytes: 2, ramGB: 16, reserveGB: 4, diskFreeGB: 100 };

describe('will it fit', () => {
  it('estimates an 8B Q4 model with an 8K context', () => {
    const r = estimate(base);
    expect(r.weightsBytes).toBe(4.5e9);
    expect(r.kvBytes).toBe(1_073_741_824);
    expect(r.memoryBytes).toBe(5_573_741_824);
    expect(r.memoryBudgetBytes).toBe(12 * GIB);
    expect(r.fitsMemory).toBe(true);
    expect(r.fitsDisk).toBe(true);
    expect(fmtGB(r.weightsBytes)).toBe('4.5 GB');
    expect(fmtGB(r.memoryBytes, GIB)).toBe('5.2 GB');
  });
  it('says no when a 70B FP16 model meets a 16 GB Mac', () => {
    const r = estimate({ ...base, paramsB: 70, bits: 16, layers: 80 });
    expect(r.weightsBytes).toBe(140e9);
    expect(r.fitsMemory).toBe(false);
    expect(r.fitsDisk).toBe(false);
  });
  it('derives bits per weight from the GGUF block sizes', () => {
    const b = Object.fromEntries(QUANTS.map((q) => [q.id, q.bits]));
    expect(b.q4_0).toBe((2 + 16) * 8 / 32);
    expect(b.q8_0).toBe((2 + 32) * 8 / 32);
    expect(b.q4_k).toBe(144 * 8 / 256);
    expect(b.q6_k).toBe(210 * 8 / 256);
  });
  it('rejects bad input with a sentence', () => {
    expect(checkInput(base)).toBeNull();
    expect(checkInput({ ...base, paramsB: 0 })).toMatch(/billions of parameters/);
    expect(checkInput({ ...base, context: 1.5 })).toMatch(/whole number of tokens/);
    expect(checkInput({ ...base, ramGB: Number.NaN })).toMatch(/memory in GB/);
  });
});
