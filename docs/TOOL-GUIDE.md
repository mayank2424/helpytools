# How to build a HelpyTools tool

Read this fully before writing a tool. Look at `src/tools/kit-demo/`
(the reference tool) and `src/kit/` (the shared kit) before you start.

## Environment

- Use Node 24: prefix every command with `export PATH=~/.nvm/versions/node/v24.21.0/bin:$PATH;`
- The dev server is already running at http://localhost:3210 (Astro, hot reload). **Do not start, stop or restart it.**
- **Do not add, remove or upgrade packages** and do not touch `package.json`, `pnpm-lock.yaml` or
  `pnpm-workspace.yaml`. Everything you may need is installed (see "Libraries"). If something is truly missing,
  build without it and say so in your report.
- **Do not edit shared files**: `src/kit/*`, `src/styles/*`, `src/layouts/*`, `src/pages/*`, `src/components/*`,
  `src/tools/registry.ts`, `src/tools/categories.ts`, configs, `tests/e2e/helpers.ts`, `tests/unit/*`. Other agents
  work in parallel. If the kit has a bug or lacks something, work around it inside your tool and describe the
  kit change you'd want in your report.
- You own only: `src/tools/<your slugs>/`, `tests/e2e/<your batch>.spec.ts`, `tests/fixtures/<your batch>/`,
  `scripts/engines/<your batch>.mjs`, and `scripts/fixtures/<your batch>.*` if you generate fixtures.
- No git commands. No commits.

## The contract

Each tool is a folder `src/tools/<slug>/` (slug = folder name, kebab-case, search-friendly, e.g. `merge-pdf`,
`heic-to-jpg`, `json-formatter`). It is registered automatically.

- `meta.ts` exports `const meta: ToolMeta` (type in `src/kit/types.ts`). Required: slug, name (sentence case),
  category, summary (one specific sentence, 30 to 200 characters), keywords (synonyms people type: "shrink",
  "combine", "heic"), accepts/outputs (mime types or extensions) for file tools, wave, steps (exactly 3, specific),
  faq (2 to 4 real questions with real answers), engine `{ name, approxMB }` if it downloads one, related app if
  relevant (`soundlane` for audio output problems, `unwrap` for cleaning pasted AI text, `copse` for clipboard,
  `tidzy` for finding or cleaning files on a Mac, `cleaner` for disk space tools), `browsers` note if a browser
  lacks something.
- `ui.ts` exports `function mount(root: HTMLElement, ctx: ToolContext)`. Build the UI with `src/kit/dom.ts`
  helpers (`h`, `field`, `button`, `select`, `input`, `textarea`, `checkbox`, `segmented`, `range`, `progress`,
  `dropZone`, `fileList`, `copyButton`, `announce`, `debounce`). Use `ctx.initialFiles` (files handed over from
  the tray or a chain) on mount.
- Heavy or slow work goes in a Web Worker: `src/tools/<slug>/worker.ts` using `expose()` from
  `src/kit/worker-side.ts`, called with `runJob(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), input, { onProgress, signal })`.
  Anything that can take over ~100 ms on a phone (image codecs, PDF writing, audio encoding, parsing big files)
  belongs in a worker. Offer a Cancel button (AbortController) for jobs that can run for seconds.
- Results: file tools call `ctx.emitResult({ files, summary })` (the kit renders Download, zip, tray, Send to and
  chains) and `ctx.statement({ title, lines, total, note })` (the Ledger receipt). Use `ctx.reset()` before a new
  run and `ctx.error(message)` for user-facing errors.
- Live text tools (formatters, converters, calculators) update output as you type (debounced), with Copy and
  Download buttons next to the output. They don't need `emitResult` on every keystroke. Give them a statement only
  when there's a meaningful "job" (for example a file was converted).
- Pure logic goes in `logic.ts` (no DOM) so it can be unit tested.

## Quality bar (non-negotiable)

- **Works for real.** Verify outputs by reading them back (decode the image, parse the PDF, probe the audio).
- **Wrong or corrupt input** shows a plain sentence via `ctx.error`, naming what was expected. Never a blank
  page, never an uncaught exception, never a console error.
- **Mobile.** Works at 360 px wide with no horizontal scroll. Touch targets at least 44 px (`.btn` already is).
  Use the layout classes: `.panel`, `.stack`, `.row`, `.toolbar`, `.split`, `.grid-2`, `.grid-3`, `.preview`,
  `.stat-row`/`.stat`, `.thumbs`/`.thumb`, `.out`, `.kv`, `.table`/`.table-wrap`, `.notice`, `.big-num`,
  `.code-out`, `.files`. Tool-specific CSS: inject one `<style>` via `h('style', null, css)` scoped with a class
  prefix, using only the CSS variables (`--paper --paper-2 --card --ink --ink-2 --muted --rule --rule-strong
  --amber --amber-text --amber-soft --ok --err --mono --sans`). Must look right in light and dark.
- **Design.** Ledger look: paper and ink, mono labels, generous spacing, no gradients, no emoji, no icons from
  external sets. Calm, precise, premium. Match the existing kit components; don't invent new button styles.
- **Accessible.** Every control has a visible label (`field()`), keyboard works, results are announced
  (`announce()`), images have alt text, canvas previews have an aria-label. axe must pass.
- **Fast.** `ui.ts` must import only the kit and tiny code statically. Import big libraries dynamically
  (`await import('pdf-lib')`) inside handlers or inside the worker, so the page loads instantly.
- **Engines** (wasm or models over ~1 MB that are not bundled by Vite): serve them from `/engines/...` (same
  origin; the CSP allows only HelpyTools's own origin, plus the two analytics services). Declare assets in `scripts/engines/<batch>.mjs` (see
  `scripts/copy-engines.mjs`), run `node scripts/copy-engines.mjs`, and gate the download with `engineGate()`
  from `src/kit/engine.ts` so the user sees the size first. Never load anything from a CDN or third-party origin
  at runtime. WASM that Vite can bundle via `?url` imports or `new URL(..., import.meta.url)` is fine.
  The site is **not** cross-origin isolated: no SharedArrayBuffer, use single-threaded builds.
- **Copy rules.** No en dash or em dash anywhere in your files (a test scans your source, comments too); use
  commas, colons, "to" or parentheses. Plain, friendly sentences. Never invent facts or numbers: if you state a
  fact (a limit, a format detail), be sure it's true; prices, rates or dates carry their source and date. Never
  name unreleased products (a test checks). Sentence case for names and buttons.
- **Privacy.** Never send data anywhere. No `fetch` to anything but `/engines/...` assets.

## Libraries already installed

pdf-lib (+ @pdf-lib/fontkit to embed the self-hosted Plex fonts in `public/fonts` for Unicode text), pdfjs-dist, mupdf (AGPL, fine), @jsquash/{jpeg,png,webp,avif,jxl,oxipng,resize}, libheif-js, exifr,
piexifjs, svgo, gifenc, mediabunny, @mediabunny/mp3-encoder, @ffmpeg/ffmpeg + @ffmpeg/util + @ffmpeg/core
(single-thread core), tesseract.js, @huggingface/transformers, @imgly/background-removal, fflate,
libarchive.js, mammoth, marked, turndown, dompurify, xlsx (SheetJS 0.20.3), js-yaml, smol-toml,
fast-xml-parser, qrcode, zxing-wasm, sql-formatter, prettier (standalone), terser, diff, cronstrue,
ua-parser-js, hash-wasm, plist, bplist-parser, fuse.js. Browser APIs: WebCodecs, Web Audio, MediaRecorder,
getDisplayMedia, getUserMedia, canvas, OffscreenCanvas, speechSynthesis, CompressionStream, crypto.subtle.

## Tests (required for every tool)

- Unit: `src/tools/<slug>/logic.test.ts` with exact expected values for the pure logic (Vitest, happy-dom).
  Run: `npx vitest run src/tools/<slug>`.
- End to end: `tests/e2e/<batch>.spec.ts` using `tests/e2e/helpers.ts` (`openTool`, `drop`, `fixture`,
  `downloadResult`, `readDownload`, `watchErrors`, `toolError`, `expectNoA11yViolations`,
  `expectNoHorizontalScroll`, `watchExternal`). Every test must end with `expect(external).toEqual([])` from
  `watchExternal(page)`: many libraries default to loading wasm, workers or models from a CDN, which the production
  CSP blocks. Point them at `/engines/...` instead. For each tool: a happy path whose output is verified by reading it back, a wrong
  or corrupt input case, and zero console errors. Add `@mobile` in the test title for at least one test per tool
  family so it also runs at 360 px. One axe check per tool page (can be a loop over slugs).
  Run: `npx playwright test <batch> --project=chromium --project=webkit --workers=2` (and
  `--project=mobile` for the @mobile ones).
- Fixtures go in `tests/fixtures/<batch>/`, small (keep each under 2 MB). Generate them with a script you keep in
  `scripts/fixtures/<batch>.*` (ffmpeg and sips are installed; pdf-lib in a Node script makes PDFs). Include at
  least one corrupt file per input type (e.g. random bytes with the right extension).
- Before you finish: all your unit tests and e2e tests green on chromium and webkit, plus a screenshot check of
  3 representative tools at 390 px and 1440 px with `node scripts/shot.mjs /<slug> 390 light out.png` and in dark
  mode; look at the screenshots and fix anything that looks off.

## Your report

Lead with: the tools you built (slugs), test results (counts per project), anything that doesn't work in a browser
and how the page says so, kit changes you'd want, and engine assets added (sizes).
