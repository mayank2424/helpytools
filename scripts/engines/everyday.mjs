// Everyday batch engine assets, served from HelpyTools's own origin under /engines.
export default [
  // libarchive.js (open-rar-7z): the module worker and its wasm must sit side by side.
  { from: 'node_modules/libarchive.js/dist/worker-bundle.js', to: 'libarchive/worker-bundle.js' },
  { from: 'node_modules/libarchive.js/dist/libarchive.wasm', to: 'libarchive/libarchive.wasm' },
  // European Central Bank daily euro foreign exchange reference rates (currency-converter), refreshed on every build.
  { url: 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml', to: 'rates/eurofxref-daily.xml', fresh: true },
];
