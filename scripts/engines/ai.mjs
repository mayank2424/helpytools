// AI batch engine assets, served from HelpyTools's own origin under /engines.
// transcribe-audio and auto-captions reuse the Whisper model and onnxruntime-web declared in audio.mjs.
// image-to-text reuses /engines/tesseract/ declared in pdf.mjs.

// remove-background: @imgly/background-removal 1.7.0 (AGPL) reads resources.json from its publicPath, then the
// chunks it lists. Only the chunks of the smallest model (isnet_quint8, 44.3 MB) and the plain wasm build of
// onnxruntime-web 1.21.0 (11.8 MB, no WebGPU) are copied. Chunk names are content hashes from that resources.json.
const IMGLY = 'https://staticimgly.com/@imgly/background-removal-data/1.7.0/dist';
const imglyChunks = [
  // /models/isnet_quint8 (11 chunks)
  'f27ae13d9f59f61a6a1b5d9a91c203f2c613346083f02072c27c91672ccda8cf',
  '064e16ef5bd663f4c8b2d2531c018973282906db2b80c9995731340b84d28a47',
  '829842727f98368990f103f052e112e521dd27123b9f6b8615efa6cb32bfaa4f',
  '9d4c548caff42434be7b42d2f46e35a0da25f4d679ff4218b72bc8cf8fd4d291',
  'f3ce5fa0c5dc650423b4cb885d9fce1dbf043ee002c4a161688f36c2d2a122e0',
  '0a2415f50fe3072be594f7c4c66787f9465efed8dae6010b02f8575ea36bf81b',
  'a2385cccf96fda2efcf32b61349bc9c3a8ccb9be2246e45db6bfca6e37b78117',
  'ef08462567a199c89e0701ad47876c8fdc1b5eb487bbd6c2b58dd65fdc8bdc47',
  'e57a35056b1480bc581977524cf0c19994542cb044626cfffca0b304a6cf227c',
  'b7b88898b9ab9e43209322097282f88e9e02315273e291373366261cd0a77059',
  'b275d60a2e1790daff7c9040fd99a3897bfdf7d1550da1ccf8bea60902e9c585',
  // /onnxruntime-web/ort-wasm-simd-threaded.wasm (3 chunks) and .mjs (1 chunk)
  '3dae4038fc722ce4ce041fbc9c63fd5c2d9864bc732a01994518f96e9ec2f357',
  'ff8e86f29887739d249494309ca84dff33bef456c0346c2bbfcd21e3b388d87a',
  '84addde9e759e397be2ee00d49a52dbf1b1a98863df325dc1c080252cbfe5fd9',
  'aa485cf3fa61ca007b3e1ca7b65068328270f072b61cdda490b732211e1da5d9',
];

// upscale-image: Swin2SR lightweight x2 (Apache-2.0, base model caidas/swin2SR-lightweight-x2-64), fp32 ONNX, 8.1 MB.
const SR = 'Xenova/swin2SR-lightweight-x2-64';
const srFiles = ['config.json', 'preprocessor_config.json', 'onnx/model.onnx'];

export default [
  { url: `${IMGLY}/resources.json`, to: 'imgly/resources.json' },
  ...imglyChunks.map((c) => ({ url: `${IMGLY}/${c}`, to: `imgly/${c}` })),
  ...srFiles.map((f) => ({ url: `https://huggingface.co/${SR}/resolve/main/${f}`, to: `models/${SR}/${f}` })),
];
