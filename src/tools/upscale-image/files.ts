/** The upscale model files and their sizes in bytes (as served from /engines), for progress and the size notice. */
export const SR_MODEL = 'Xenova/swin2SR-lightweight-x2-64';
const M = `/engines/models/${SR_MODEL}/`;

export const SR_FILES: { path: string; bytes: number }[] = [
  { path: `${M}config.json`, bytes: 801 },
  { path: `${M}preprocessor_config.json`, bytes: 152 },
  { path: `${M}onnx/model.onnx`, bytes: 8_078_888 },
];

/** The model (8.1 MB) plus onnxruntime-web's wasm (26.9 MB), shared with Whisper: about 35 MB. */
export const SR_MB = Math.round((SR_FILES.reduce((n, f) => n + f.bytes, 0) + 26_861_777) / 1e6);
