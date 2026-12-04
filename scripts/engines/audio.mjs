// Audio batch engine assets, served from HelpyTools's own origin under /engines.
// transcribe-audio (and the video batch's auto-captions) run Whisper with @huggingface/transformers.
// Keep these paths exactly: /engines/ort/ for onnxruntime-web, /engines/models/<model id>/ for the model.
import { realpathSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = process.cwd();
// onnxruntime-web is a dependency of transformers (pnpm keeps it next to the package), so resolve it from there.
const ortDist = relative(ROOT, join(realpathSync(join(ROOT, 'node_modules/@huggingface/transformers')), '../../onnxruntime-web/dist'));

const MODEL = 'onnx-community/whisper-base';
const HF = `https://huggingface.co/${MODEL}/resolve/main`;
const modelFiles = [
  'config.json',
  'generation_config.json',
  'preprocessor_config.json',
  'tokenizer.json',
  'tokenizer_config.json',
  // q8 weights (transformers dtype "q8" reads the *_quantized.onnx files): 23.2 MB + 53.7 MB.
  'onnx/encoder_model_quantized.onnx',
  'onnx/decoder_model_merged_quantized.onnx',
];

export default [
  // transformers imports onnxruntime-web/webgpu, which loads the asyncify build (WebGPU and plain wasm).
  { from: `${ortDist}/ort-wasm-simd-threaded.asyncify.mjs`, to: 'ort/ort-wasm-simd-threaded.asyncify.mjs' },
  { from: `${ortDist}/ort-wasm-simd-threaded.asyncify.wasm`, to: 'ort/ort-wasm-simd-threaded.asyncify.wasm' },
  ...modelFiles.map((f) => ({ url: `${HF}/${f}`, to: `models/${MODEL}/${f}` })),
];
