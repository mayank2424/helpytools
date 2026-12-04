import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'word-to-markdown',
  added: '2026-12-02',
  name: 'Word to Markdown',
  category: 'text',
  summary: 'Convert Word .docx documents to clean Markdown, HTML or plain text, keeping headings, lists, tables, links and optionally images.',
  keywords: ['docx to markdown', 'word to md', 'docx to html', 'word to html', 'docx to text', 'convert word document', 'mammoth', 'extract text from word'],
  accepts: ['.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  outputs: ['text/markdown', 'text/html', 'text/plain'],
  wave: 1,
  steps: [
    'Drop one or more Word .docx files.',
    'Choose Markdown, HTML or plain text, and whether to keep images inside the file as data URLs.',
    'Check the preview, then download the converted files.',
  ],
  faq: [
    { q: 'What is kept from the Word document?', a: 'Headings, paragraphs, bold and italic, lists, tables, links, footnotes and images. The conversion uses the document\'s structure (Heading 1, Heading 2 and so on), not its exact fonts, colours or layout.' },
    { q: 'Can it open old .doc files?', a: 'No. Only .docx (Word 2007 and later) is supported. Open the .doc in Word, Pages or LibreOffice and save it as .docx first.' },
    { q: 'How are images handled?', a: 'With "Keep images" on, each picture is embedded in the output as a data URL, so the file is self-contained but larger. Turn it off to drop images and keep the text light.' },
  ],
};
