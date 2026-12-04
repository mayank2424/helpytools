// PDF batch engine assets, served from HelpyTools's own origin under /engines.
import { realpathSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = process.cwd();
// tesseract.js-core is a dependency of tesseract.js (pnpm keeps it next to the package), so resolve it from there.
const tessCore = relative(ROOT, join(realpathSync(join(ROOT, 'node_modules/tesseract.js')), '../tesseract.js-core'));

export default [
  // MuPDF (AGPL): protect, unlock, compress, grayscale and redact. Loaded behind an engine gate (about 10 MB).
  { from: 'node_modules/mupdf/dist/mupdf-wasm.wasm', to: 'mupdf/mupdf-wasm.wasm' },
  // pdf.js data the worker fetches on demand: standard 14 fonts, CMaps for CJK text, and image decoders (JPX, JBIG2).
  { from: 'node_modules/pdfjs-dist/standard_fonts', to: 'pdfjs/standard_fonts' },
  { from: 'node_modules/pdfjs-dist/cmaps', to: 'pdfjs/cmaps' },
  { from: 'node_modules/pdfjs-dist/wasm', to: 'pdfjs/wasm' },
  // tesseract.js (ocr-pdf). Same paths as the images batch: /engines/tesseract/ holds the worker, the cores and eng.
  { from: 'node_modules/tesseract.js/dist/worker.min.js', to: 'tesseract/worker.min.js' },
  { from: `${tessCore}/tesseract-core-lstm.wasm.js`, to: 'tesseract/tesseract-core-lstm.wasm.js' },
  { from: `${tessCore}/tesseract-core-simd-lstm.wasm.js`, to: 'tesseract/tesseract-core-simd-lstm.wasm.js' },
  { from: `${tessCore}/tesseract-core-relaxedsimd-lstm.wasm.js`, to: 'tesseract/tesseract-core-relaxedsimd-lstm.wasm.js' },
  { url: 'https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', to: 'tesseract/eng.traineddata.gz' },
];
