/** The Whisper engine files and their sizes in bytes (as served from /engines), for progress and the size notice. */
export const WHISPER_MODEL = 'onnx-community/whisper-base';
const M = `/engines/models/${WHISPER_MODEL}/`;

export const WHISPER_FILES: { path: string; bytes: number }[] = [
  { path: `${M}config.json`, bytes: 2_243 },
  { path: `${M}generation_config.json`, bytes: 3_832 },
  { path: `${M}preprocessor_config.json`, bytes: 339 },
  { path: `${M}tokenizer.json`, bytes: 2_480_466 },
  { path: `${M}tokenizer_config.json`, bytes: 282_682 },
  { path: `${M}onnx/encoder_model_quantized.onnx`, bytes: 23_201_314 },
  { path: `${M}onnx/decoder_model_merged_quantized.onnx`, bytes: 53_693_315 },
];

/** Model files plus onnxruntime-web's wasm (26.9 MB): about 107 MB in all. */
export const WHISPER_MB = Math.round((WHISPER_FILES.reduce((n, f) => n + f.bytes, 0) + 26_861_777) / 1e6);
export const WHISPER_NAME = 'Whisper base';
