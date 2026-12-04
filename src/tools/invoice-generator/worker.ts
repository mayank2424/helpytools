import { expose } from '../../kit/worker-side';
import { buildInvoicePdf, type InvoiceData } from './pdf';
import { woffToSfnt } from './woff';
// IBM Plex Sans (the site's own font), WOFF 1.0 files bundled by Vite and served from HelpyTools's origin.
import r0 from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff?url';
import r1 from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-ext-400-normal.woff?url';
import b0 from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff?url';
import b1 from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-ext-600-normal.woff?url';

async function font(url: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error('The invoice font did not load. Check your connection and try again.');
  return woffToSfnt(new Uint8Array(await res.arrayBuffer()));
}

expose<InvoiceData, Uint8Array>(async (data, progress) => {
  progress(0.1, 'Loading fonts');
  const [a, b, c, d] = await Promise.all([r0, r1, b0, b1].map(font));
  progress(0.5, 'Laying out the invoice');
  const pdf = await buildInvoicePdf(data, { regular: [a, b], bold: [c, d] });
  progress(1, 'Done');
  return pdf;
}, (out) => [out.buffer as ArrayBuffer]);
