/**
 * Tools by profession: the same tools, grouped by the jobs someone in that line of work does.
 * tests/unit/roles.test.ts checks every slug is a real, listed tool. Copy stays general and true.
 */
import type { CategoryId } from '../tools/categories';

export interface RoleJob { title: string; blurb: string; tools: string[] }
export interface Role {
  id: string;
  name: string;
  /** "Tools for ___" */
  plural: string;
  tagline: string;
  /** Friendly headline on the role's page. */
  headline: string;
  /** One word for the rotating home headline. */
  word: string;
  /** Section whose colour the role uses. */
  category: CategoryId;
  /** Starter prompts for the chat view. */
  asks: string[];
  /** The handful shown on the home page when this role is picked. */
  top: string[];
  jobs: RoleJob[];
}

export const ROLES: Role[] = [
  { id: 'designers', name: 'Designer', plural: 'designers', category: 'image',
    headline: 'From first palette to final export, in one tab.', word: 'designers',
    tagline: 'Colours, type, icons, mockups and export, without opening a heavy app.',
    asks: ['Pull a colour palette from an image', 'Make a favicon from my logo', 'Check colour contrast'],
    top: ['image-color-palette', 'type-scale', 'contrast-checker', 'remove-background', 'svg-optimizer', 'favicon-generator', 'screenshot-framer', 'compress-image'],
    jobs: [
      { title: 'Colour and type', blurb: 'Build a palette, check it is readable and set your sizes.', tools: ['image-color-palette', 'color-picker-from-image', 'color-converter', 'contrast-checker', 'gradient-generator', 'shadow-generator', 'type-scale', 'aspect-ratio-calculator'] },
      { title: 'Icons and SVG', blurb: 'Clean up vectors and make every icon size a product needs.', tools: ['svg-optimizer', 'svg-to-png', 'svg-to-jpg', 'favicon-generator', 'app-icon-generator', 'sprite-sheet', 'ico-to-png'] },
      { title: 'Mockups and presenting', blurb: 'Frame screenshots and compare versions for a review.', tools: ['screenshot-framer', 'browser-mockup', 'macos-window', 'compare-images', 'collage-maker', 'add-text-to-image', 'social-image-sizes'] },
      { title: 'Prepare and export', blurb: 'Cut out, resize, sharpen and shrink assets for handoff.', tools: ['remove-background', 'resize-image', 'crop-image', 'upscale-image', 'compress-image', 'convert-image', 'png-to-webp', 'lorem-ipsum'] },
    ] },
  { id: 'developers', name: 'Developer', plural: 'developers', category: 'dev',
    headline: 'The small jobs you do every day, done in seconds.', word: 'developers',
    tagline: 'Format, convert, decode and compare, with your data staying on your machine.',
    asks: ['Format this JSON', 'Compare two JSON files', 'Decode a JWT'],
    top: ['json-formatter', 'json-diff', 'jwt-decoder', 'regex-tester', 'base64', 'timestamp-converter', 'html-viewer', 'token-counter'],
    jobs: [
      { title: 'JSON and data', blurb: 'Tidy, compare and convert payloads and config.', tools: ['json-formatter', 'json-diff', 'json-to-typescript', 'json-to-yaml', 'csv-studio', 'csv-to-sql', 'csv-to-json', 'xml-to-json', 'json-sort-keys'] },
      { title: 'Format and preview code', blurb: 'Clean up code and see HTML render as you type.', tools: ['code-formatter', 'html-viewer', 'sql-formatter', 'css-formatter', 'code-minifier', 'text-diff', 'markdown-editor', 'code-to-image'] },
      { title: 'Decode, encode and generate', blurb: 'The small conversions you look up every week.', tools: ['jwt-decoder', 'base64', 'url-encoder', 'hash-generator', 'uuid-generator', 'sample-data-generator', 'barcode-generator', 'regex-tester', 'cron-explainer'] },
      { title: 'Secrets, security and AI', blurb: 'Check what you are about to share, and size up prompts.', tools: ['secret-scanner', 'env-diff', 'password-generator', 'totp-generator', 'token-counter', 'llm-cost-calculator', 'context-packer', 'claude-md-checker'] },
    ] },
  { id: 'devrel', name: 'DevRel', plural: 'DevRel and advocates', category: 'social',
    headline: 'Record the demo, show the code, ship the post.', word: 'DevRel',
    tagline: 'Demos, code pictures, docs and event bits, ready to post.',
    asks: ['Turn a screen recording into a GIF', 'Make a picture of this code', 'Add captions to my demo video'],
    top: ['code-to-image', 'screen-recorder', 'video-to-gif', 'screenshot-framer', 'meta-tag-preview', 'auto-captions', 'thread-splitter', 'qr-code-generator'],
    jobs: [
      { title: 'Record a demo', blurb: 'Capture your screen, cut it down and turn it into a GIF.', tools: ['screen-recorder', 'webcam-recorder', 'trim-video', 'video-to-gif', 'compress-video', 'auto-captions'] },
      { title: 'Show code and screenshots', blurb: 'Make snippets and screenshots look good in a post or slide.', tools: ['code-to-image', 'screenshot-framer', 'browser-mockup', 'macos-window', 'redact-screenshot', 'add-text-to-image'] },
      { title: 'Write and publish', blurb: 'Docs, READMEs, link previews and threads.', tools: ['markdown-editor', 'markdown-table-generator', 'html-to-markdown', 'meta-tag-preview', 'thread-splitter', 'x-post-image', 'linkedin-post-image', 'clean-ai-text'] },
      { title: 'Talks and events', blurb: 'Links for slides and times that work across zones.', tools: ['qr-code-generator', 'url-to-qr-code', 'utm-builder', 'calendar-event-generator', 'meeting-planner', 'time-zone-converter', 'timer'] },
    ] },
  { id: 'filmmakers', name: 'Filmmaker', plural: 'filmmakers and editors', category: 'video',
    headline: 'Cut, caption and deliver, with no upload wait.', word: 'filmmakers',
    tagline: 'Cut, convert, caption and deliver footage without waiting on an upload.',
    asks: ['Trim a video', 'Add up my clip lengths', 'Burn subtitles into a video'],
    top: ['trim-video', 'timecode-calculator', 'compress-video', 'convert-video', 'burn-subtitles', 'auto-captions', 'extract-audio', 'video-frame-grabber'],
    jobs: [
      { title: 'Cut and assemble', blurb: 'Trim, join and reframe clips.', tools: ['trim-video', 'merge-videos', 'crop-video', 'resize-video', 'rotate-video', 'change-video-speed', 'timecode-calculator', 'aspect-ratio-calculator'] },
      { title: 'Convert and deliver', blurb: 'Get footage into the format and size a client or site needs.', tools: ['convert-video', 'mov-to-mp4', 'mkv-to-mp4', 'compress-video', 'compress-video-for-email', 'video-info', 'mute-video'] },
      { title: 'Captions and subtitles', blurb: 'Make subtitles from speech and burn them in.', tools: ['auto-captions', 'audio-to-srt', 'burn-subtitles', 'transcribe-audio'] },
      { title: 'Sound and stills', blurb: 'Pull audio out, fix levels and grab frames.', tools: ['extract-audio', 'change-volume', 'fade-audio', 'trim-audio', 'bpm-finder', 'video-frame-grabber', 'waveform-image'] },
    ] },
  { id: 'creators', name: 'Content creator', plural: 'content creators', category: 'audio',
    headline: 'Make it fit every platform, first time.', word: 'creators',
    tagline: 'Posts, thumbnails, clips and captions sized right for every platform.',
    asks: ['Split a long post into a thread', 'Resize a photo for Instagram', 'Make a GIF from a video'],
    top: ['thread-splitter', 'social-image-sizes', 'video-to-gif', 'auto-captions', 'remove-background', 'compress-video', 'add-text-to-image', 'character-counter'],
    jobs: [
      { title: 'Images for every platform', blurb: 'The right size for each post, banner and story.', tools: ['social-image-sizes', 'instagram-post-size', 'instagram-story-size', 'youtube-banner', 'x-post-image', 'linkedin-banner', 'add-text-to-image', 'remove-background', 'collage-maker'] },
      { title: 'Short video', blurb: 'Crop, caption and shrink clips so they upload first time.', tools: ['crop-video', 'trim-video', 'auto-captions', 'burn-subtitles', 'compress-video', 'video-to-gif', 'change-video-speed'] },
      { title: 'Writing and captions', blurb: 'Fit the limit and read well.', tools: ['thread-splitter', 'utm-builder', 'character-counter', 'word-counter', 'reading-time', 'readability-checker', 'clean-ai-text', 'title-case'] },
      { title: 'Voice and audio', blurb: 'Record, clean up and turn speech into text.', tools: ['voice-recorder', 'trim-audio', 'change-volume', 'transcribe-audio', 'text-to-speech', 'video-to-mp3', 'waveform-image'] },
    ] },
  { id: 'students', name: 'Student', plural: 'students', category: 'pdf',
    headline: 'Hand it in on time, in the right format.', word: 'students',
    tagline: 'Assignments, notes, forms and grades, sorted before the deadline.',
    asks: ['Merge my PDFs for an assignment', 'Count words in my essay', 'Work out my GPA'],
    top: ['merge-pdf', 'compress-pdf', 'images-to-pdf', 'word-counter', 'gpa-calculator', 'attendance-calculator', 'heic-to-jpg', 'pomodoro-timer'],
    jobs: [
      { title: 'Hand in work', blurb: 'One tidy PDF that fits the upload box.', tools: ['merge-pdf', 'compress-pdf', 'add-page-numbers', 'images-to-pdf', 'split-pdf', 'sign-pdf', 'fill-pdf-form'] },
      { title: 'Notes and reading', blurb: 'Make scans searchable and pull text out.', tools: ['ocr-pdf', 'pdf-to-text', 'image-to-text', 'transcribe-audio', 'markdown-editor', 'text-to-speech'] },
      { title: 'Writing', blurb: 'Check length and how it reads.', tools: ['word-counter', 'character-counter', 'readability-checker', 'reading-time', 'case-converter', 'text-diff'] },
      { title: 'Grades, time and forms', blurb: 'Know where you stand and get photos form ready.', tools: ['gpa-calculator', 'attendance-calculator', 'percentage-calculator', 'pomodoro-timer', 'heic-to-jpg', 'resize-image', 'compress-image'] },
    ] },
];

export const roleById = (id: string) => ROLES.find((r) => r.id === id);
