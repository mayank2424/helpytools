import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'file-privacy-check',
  added: '2026-12-04',
  name: 'File privacy check',
  category: 'security',
  summary: 'Drop a photo, PDF, Office file or song to see the hidden details it gives away: GPS location, author, company, device and dates.',
  keywords: ['metadata checker', 'file metadata', 'hidden data', 'privacy check', 'exif gps', 'document author', 'docx metadata', 'pdf author', 'what does my file reveal', 'remove personal information', 'id3 tags', 'document inspector'],
  accepts: ['image/*', 'application/pdf', '.docx', '.xlsx', '.pptx', '.odt', '.ods', '.odp', 'audio/*', 'video/*', '.heic'],
  wave: 2,
  steps: [
    'Drop any file: a photo, PDF, Word, Excel or PowerPoint file, or an audio or video file.',
    'See what is embedded, grouped by risk: location and names first, then devices and dates.',
    'Follow the link to the matching HelpyTools cleaner, or the tip for files HelpyTools cannot clean yet.',
  ],
  faq: [
    { q: 'What does it read?', a: 'Photos: EXIF, GPS, IPTC and XMP fields (with exifr). PDFs: the document information dictionary and whether an XMP block is present (with pdf-lib). Word, Excel and PowerPoint: docProps/core.xml and app.xml (author, last saved by, company, manager, dates, editing time), custom properties, comment authors and tracked changes. OpenDocument: meta.xml. Audio and video: title, artist, comment, dates, embedded pictures and other text tags (with Mediabunny).' },
    { q: 'Is my file uploaded?', a: 'No. The file is read in a background worker on this page. Nothing is sent anywhere.' },
    { q: 'Does no findings mean the file is safe?', a: 'Not quite. This checks embedded metadata, not the visible content: names in the text, faces in a photo or a signature on a page are not checked. Some formats also hide data this tool does not read.' },
    { q: 'How do I remove what it found?', a: 'For photos use Remove photo metadata, and for PDFs use the PDF metadata tool, both on HelpyTools. For Office files, use the Document Inspector in Office for Windows. The page shows the right option for your file.' },
  ],
};
