// Developer batch engine assets, served from HelpyTools's own origin under /engines.
export default [
  // zxing-wasm reader build (qr-code-reader). The version is in the path so a new release never mixes with a cached old one.
  { from: 'node_modules/zxing-wasm/dist/reader/zxing_reader.wasm', to: 'zxing-wasm-3.1.8/zxing_reader.wasm' },
];
