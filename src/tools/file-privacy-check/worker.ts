/// <reference lib="webworker" />
/** Reads embedded metadata. Libraries load on demand inside this worker so the page stays light. */
import { expose } from '../../kit/worker-side';
import { classify, imageReport, pdfReport, officeReport, odfReport, mediaReport, cleanerFor, type Report, type PdfInfo, xmlText } from './logic';

const HEAD = 64 * 1024;

expose<File, Report>(async (file) => {
  const head = new Uint8Array(await file.slice(0, HEAD).arrayBuffer());
  const { kind, format } = classify(head, file.name);
  const notes: string[] = [];
  const base = { kind, format, notes, cleaner: cleanerFor(kind, format) };

  if (kind === 'image') {
    const { readMetadata } = await import('../remove-exif/read');
    const m = await readMetadata(new Uint8Array(await file.arrayBuffer()));
    if (/GIF/.test(format)) notes.push('GIF files rarely carry metadata beyond comments.');
    return { ...base, groups: imageReport(m as Record<string, unknown> | null) };
  }

  if (kind === 'pdf') {
    const { PDFDocument, PDFName, PDFRawStream } = await import('pdf-lib');
    let doc;
    try { doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true, updateMetadata: false, throwOnInvalidObject: false }); } catch {
      throw new Error(`${file.name} starts like a PDF but could not be read. It may be damaged.`);
    }
    if (doc.isEncrypted) {
      notes.push('This PDF is encrypted, so its metadata cannot be read here without the password. Unlock it first with the HelpyTools unlock PDF tool.');
      return { ...base, groups: [] };
    }
    const safe = <T,>(f: () => T) => { try { return f(); } catch { return undefined; } };
    const info: PdfInfo = {
      encrypted: false, title: safe(() => doc.getTitle()), author: safe(() => doc.getAuthor()), subject: safe(() => doc.getSubject()),
      keywords: safe(() => doc.getKeywords()), creator: safe(() => doc.getCreator()), producer: safe(() => doc.getProducer()),
      created: safe(() => doc.getCreationDate()), modified: safe(() => doc.getModificationDate()), xmp: false,
    };
    const ref = doc.catalog.get(PDFName.of('Metadata'));
    const stream = ref ? safe(() => doc.context.lookup(ref)) : undefined;
    if (stream) {
      info.xmp = true;
      if (stream instanceof PDFRawStream && !stream.dict.get(PDFName.of('Filter'))) {
        const xml = new TextDecoder().decode(stream.contents);
        info.xmpCreator = xmlText(xml, 'creator');
        info.xmpTool = xmlText(xml, 'CreatorTool');
      }
    }
    notes.push(`${doc.getPageCount()} ${doc.getPageCount() === 1 ? 'page' : 'pages'}. Text, comments and form fields inside the pages are not checked here.`);
    return { ...base, groups: pdfReport(info) };
  }

  if (kind === 'zip') {
    const { unzipSync, strFromU8 } = await import('fflate');
    let files: Record<string, Uint8Array>;
    const wanted = /^(\[Content_Types\]\.xml|docProps\/.*\.xml|word\/(document|comments)\.xml|xl\/comments\d*\.xml|xl\/threadedComments\/.*\.xml|xl\/persons\/person\.xml|ppt\/comments\/.*\.xml|ppt\/commentAuthors\.xml|meta\.xml|mimetype)$/;
    try { files = unzipSync(new Uint8Array(await file.arrayBuffer()), { filter: (f) => wanted.test(f.name) && f.originalSize < 50_000_000 }); } catch {
      throw new Error(`${file.name} looks like a ZIP based file but could not be opened. It may be damaged or encrypted.`);
    }
    const text: Record<string, string> = {};
    for (const [n, b] of Object.entries(files)) text[n] = strFromU8(b);
    if (text['[Content_Types].xml']) {
      const ct = text['[Content_Types].xml'];
      const fmt = /wordprocessingml/.test(ct) ? 'Word document' : /spreadsheetml/.test(ct) ? 'Excel workbook' : /presentationml/.test(ct) ? 'PowerPoint presentation' : 'Office document';
      notes.push('To clean an Office file, Microsoft Office on Windows has File, Info, Check for Issues, Inspect Document.');
      return { kind: 'office', format: fmt, notes, groups: officeReport(text) };
    }
    if (text.mimetype?.startsWith('application/vnd.oasis.opendocument') && text['meta.xml']) {
      notes.push('LibreOffice can remove personal data on save: Tools, Options, LibreOffice, Security, Options, Remove personal information on saving.');
      return { kind: 'odf', format: 'OpenDocument file', notes, groups: odfReport(text['meta.xml']) };
    }
    notes.push('This is a ZIP archive. Each file inside can carry its own metadata: unzip it and check them one by one.');
    return { ...base, groups: [] };
  }

  if (kind === 'media') {
    const { Input, ALL_FORMATS, BlobSource } = await import('mediabunny');
    try {
      const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
      const tags = await input.getMetadataTags();
      return { ...base, groups: mediaReport(tags as unknown as Record<string, unknown>) };
    } catch {
      throw new Error(`${file.name} looks like ${format} but its tags could not be read. It may be damaged.`);
    }
  }

  notes.push('This file type is not one this tool knows. It reads photos (JPEG, PNG, WebP, HEIC, TIFF), PDFs, Word, Excel and PowerPoint files, OpenDocument files, and audio and video files.');
  return { ...base, groups: [] };
});
