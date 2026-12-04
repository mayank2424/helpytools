/** Local AI models: storage paths and the "will it fit" estimate. No DOM. */

export interface Quant { id: string; label: string; bits: number }

/**
 * Bits per weight from the block layouts in llama.cpp's ggml-common.h: e.g. Q4_0 stores 32 weights in 18 bytes
 * (a 16-bit scale plus 32 four-bit values) = 4.5 bits. K-quants use 256-weight super-blocks.
 */
export const QUANTS: Quant[] = [
  { id: 'f32', label: 'FP32 (32-bit)', bits: 32 },
  { id: 'f16', label: 'FP16 or BF16 (16-bit)', bits: 16 },
  { id: 'q8_0', label: 'Q8_0 (8-bit)', bits: 8.5 },
  { id: 'q6_k', label: 'Q6_K', bits: 6.5625 },
  { id: 'q5_k', label: 'Q5_K (Q5_K_M, Q5_K_S)', bits: 5.5 },
  { id: 'q4_k', label: 'Q4_K (Q4_K_M, Q4_K_S)', bits: 4.5 },
  { id: 'q4_0', label: 'Q4_0', bits: 4.5 },
  { id: 'q3_k', label: 'Q3_K (Q3_K_M, Q3_K_S)', bits: 3.4375 },
  { id: 'q2_k', label: 'Q2_K', bits: 2.625 },
];

export interface FitInput {
  /** Parameters in billions. */
  paramsB: number;
  bits: number;
  context: number;
  layers: number;
  kvHeads: number;
  headDim: number;
  /** Bytes per KV cache element: 2 for FP16, 1 for 8-bit. */
  kvBytes: number;
  /** Mac memory in GB as Apple counts it (GiB). */
  ramGB: number;
  /** Memory to keep free for macOS and other apps, GiB. */
  reserveGB: number;
  /** Free disk in GB (1000^3, like Finder). */
  diskFreeGB: number;
}

export interface FitResult {
  weightsBytes: number;
  kvBytes: number;
  memoryBytes: number;
  memoryBudgetBytes: number;
  fitsMemory: boolean;
  fitsDisk: boolean;
  diskFreeBytes: number;
}

export const GIB = 1024 ** 3;

export function estimate(i: FitInput): FitResult {
  const weightsBytes = (i.paramsB * 1e9 * i.bits) / 8;
  const kvBytes = 2 * i.layers * i.context * i.kvHeads * i.headDim * i.kvBytes;
  const memoryBytes = weightsBytes + kvBytes;
  const memoryBudgetBytes = Math.max(0, (i.ramGB - i.reserveGB) * GIB);
  const diskFreeBytes = i.diskFreeGB * 1e9;
  return { weightsBytes, kvBytes, memoryBytes, memoryBudgetBytes, fitsMemory: memoryBytes <= memoryBudgetBytes, fitsDisk: weightsBytes <= diskFreeBytes, diskFreeBytes };
}

/** Validate inputs; returns a plain sentence for the first problem, or null. */
export function checkInput(i: FitInput): string | null {
  const pos = (v: number) => Number.isFinite(v) && v > 0;
  if (!pos(i.paramsB) || i.paramsB > 10000) return 'Enter the model size in billions of parameters, for example 8 for an 8B model.';
  if (!pos(i.bits) || i.bits > 32) return 'Bits per weight must be between 1 and 32.';
  if (!Number.isInteger(i.context) || i.context < 1 || i.context > 10_000_000) return 'Context length must be a whole number of tokens, for example 8192.';
  if (!Number.isInteger(i.layers) || i.layers < 1 || i.layers > 1000) return 'Layers must be a whole number, for example 32.';
  if (!Number.isInteger(i.kvHeads) || i.kvHeads < 1 || i.kvHeads > 1024) return 'KV heads must be a whole number, for example 8.';
  if (!Number.isInteger(i.headDim) || i.headDim < 1 || i.headDim > 4096) return 'Head size must be a whole number, for example 128.';
  if (!pos(i.ramGB)) return 'Enter your Mac\'s memory in GB, for example 16.';
  if (!Number.isFinite(i.reserveGB) || i.reserveGB < 0) return 'Memory to keep free must be zero or more.';
  if (!Number.isFinite(i.diskFreeGB) || i.diskFreeGB < 0) return 'Free disk space must be zero or more.';
  return null;
}

export const fmtGB = (bytes: number, base = 1e9) => `${(bytes / base).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} GB`;
