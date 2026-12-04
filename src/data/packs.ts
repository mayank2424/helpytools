/**
 * Student packs: one-click chains for common school jobs. Each pack is a chain (kit/chain.ts), so the result of
 * one step is handed to the next. tests/unit/packs.test.ts checks every step exists and accepts what the step
 * before it makes. Copy stays general: no claims about any portal's size limits.
 */
import type { CategoryId } from '../tools/categories';

export interface Pack {
  id: string;
  title: string;
  /** When you would reach for it. */
  when: string;
  blurb: string;
  steps: string[];
  /** Section whose colour and glyph the pack card uses. */
  category: CategoryId;
}

export const PACKS: Pack[] = [
  { id: 'assignment', title: 'Hand in an assignment', when: 'Several PDFs, one upload box', category: 'pdf',
    blurb: 'Join your PDFs into one file, number the pages, then make it smaller for upload.',
    steps: ['merge-pdf', 'add-page-numbers', 'compress-pdf'] },
  { id: 'notes', title: 'Photos of notes into one PDF', when: 'Handouts or printed pages on your phone', category: 'pdf',
    blurb: 'Put your photos into one PDF, make the printed text searchable, then shrink it.',
    steps: ['images-to-pdf', 'ocr-pdf', 'compress-pdf'] },
  { id: 'iphone-notes', title: 'iPhone photos into a PDF', when: 'HEIC photos that a site will not take', category: 'image',
    blurb: 'Turn iPhone HEIC photos into JPGs, put them into one PDF, then shrink it.',
    steps: ['heic-to-jpg', 'images-to-pdf', 'compress-pdf'] },
  { id: 'form-photo', title: 'Photo for a form', when: 'An application asks for a photo', category: 'image',
    blurb: 'Crop to your face, resize to the pixel size the form asks for, then compress under its file size limit.',
    steps: ['crop-image', 'resize-image', 'compress-image'] },
  { id: 'signature', title: 'Clean signature image', when: 'A form wants your signature as a picture', category: 'image',
    blurb: 'Lift your signature off the paper, crop it tight, then resize it to what the form asks for.',
    steps: ['remove-background', 'crop-image', 'resize-image'] },
  { id: 'project-video', title: 'Project video for upload', when: 'Your video is too big to submit', category: 'video',
    blurb: 'Cut it down to the part that matters, then compress it to a file size you choose.',
    steps: ['trim-video', 'compress-video'] },
  { id: 'lecture', title: 'Lecture recording to text', when: 'You want notes from a recording', category: 'audio',
    blurb: 'Trim the recording to the lecture itself, then turn the speech into text on your device.',
    steps: ['trim-audio', 'transcribe-audio'] },
];
