# HelpyTools

Free tools for PDFs, images, video, audio, text, code and everyday jobs. Every tool runs in your browser, on your
own device: files are never uploaded and there is no sign up.

Live at [helpytools.site](https://helpytools.site). Made by Mayank Gupta ([@mayank0324](https://x.com/mayank0324)).

## What it does

- **Toolkits for what you do**: designers, developers, DevRel, filmmakers, content creators and students each get
  their tools grouped by the jobs they do every week.
- **Over 300 tools** in sections: PDF, Images, Video, Audio, Text, AI, Developer, Security, Social, Everyday, Mac and
  Receipts. Compress, convert, merge, trim, resize, count, format, check and more.
- **Drop any file on the home page** and HelpyTools tells you what it is and which tools can open it.
- **Ask Helpy**: an offline chat view that turns a plain request ("make my PDF smaller") or a dropped file into the
  right tool. It matches words and file types against the tool list; there is no AI model and nothing is sent anywhere.
- **Chains and student packs**: the result of one tool goes straight into the next (for example HEIC to JPG, then
  images to PDF, then compress).
- **Works offline** after the first visit, and can be installed as an app.

## Privacy, by design

- Files are read by the browser tab only. Heavy work (codecs, PDF writing, OCR, speech to text) runs in Web Workers
  with WebAssembly on your device.
- Bigger engines are self hosted under `/engines/`, show their size first, and download only when you use that tool.
- The Cloudflare Worker that serves the site sets a strict Content Security Policy that allows HelpyTools's own
  origin plus two analytics services, and refuses uploads. It keeps daily page totals in D1 with no identifiers, and stores an email address only
  if someone signs up for a launch email.

- Visits are counted with Cloudflare Web Analytics (no cookies) and, only for visitors who agree in the banner,
  Google Analytics. Neither can see file contents. See the [privacy page](https://helpytools.site/privacy).

## How the code is laid out

```
src/
  tools/<slug>/        one folder per tool: meta.ts, ui.ts, optional logic.ts and worker.ts, plus logic.test.ts
  kit/                 shared browser code: DOM helpers, drop zones, file previews, tray, chains, palette, chat
  components/          Astro components (top bar, sidebar, home chat, tool cards)
  pages/               Astro routes: home, a page per section, a page per tool, pinned, chains, privacy
  data/                curated lists (featured tools, student packs, icons, card art)
  styles/              site CSS and themes (warm, light, dark)
worker/                Cloudflare Worker: headers, CSP, D1 counters, launch list
scripts/               build steps (engines, OG images, post build checks) and test fixtures
tests/unit, tests/e2e  Vitest and Playwright
docs/                  TOOL-GUIDE.md (how to add a tool), DEPLOY.md, brand assets, screenshots
```

Each tool registers itself: the registry finds every `src/tools/*/meta.ts`. Read
[docs/TOOL-GUIDE.md](docs/TOOL-GUIDE.md) before adding one.

## Develop

Node 24 and pnpm.

```bash
pnpm install
pnpm dev            # http://localhost:3210
pnpm test           # unit tests (Vitest)
pnpm test:e2e       # browser tests (Playwright: Chromium, WebKit and a phone)
pnpm build          # engines, static site, split big files, OG images
pnpm test:dist      # checks over the built site
pnpm db:local && pnpm preview   # the real Worker locally on :3211
```

## Contributing

Bug reports, tool ideas and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). For security issues,
see [SECURITY.md](SECURITY.md).

## Deploying

See [docs/DEPLOY.md](docs/DEPLOY.md).

## Licence

Copyright (C) 2026 Mayank Gupta.

HelpyTools is free software: you can redistribute it and modify it under the terms of the GNU Affero General Public
License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later
version. See [LICENSE](LICENSE).

If you run a modified copy as a public website, the AGPL asks you to offer your users the source of your version.

It uses MuPDF (AGPL), FFmpeg (LGPL) and other open source libraries under their own licences.
