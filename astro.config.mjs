import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://helpytools.site',
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file', inlineStylesheets: 'never' },
  // No cross-origin isolation: WebKit rejected revalidated worker scripts under COEP, and the engines
  // run reliably single-threaded (ffmpeg core, onnx wasm) or on WebGPU where available.
  server: { port: 3210 },
  devToolbar: { enabled: false },
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  vite: {
    build: { assetsInlineLimit: 0, target: 'es2022' },
    worker: { format: 'es' },
    optimizeDeps: { exclude: ['@jsquash/jpeg', '@jsquash/png', '@jsquash/webp', '@jsquash/avif', '@jsquash/jxl', '@jsquash/oxipng', '@jsquash/resize', '@ffmpeg/ffmpeg', '@ffmpeg/util', 'mupdf', 'zxing-wasm', 'libarchive.js'] },
  },
});
