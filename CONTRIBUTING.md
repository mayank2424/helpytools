# Contributing to HelpyTools

Thanks for helping. HelpyTools is a set of small tools that run entirely in the browser, so every change has to keep
three promises: files never leave the device, every tool works without an account, and copy is plain and true.

## Ways to help

- **Report a bug**: open an issue with the tool's address, your browser and what you expected. A small sample file
  helps, but never attach anything private.
- **Ask for a tool**: open a "Tool request" issue describing the job ("I need to turn X into Y"), not just a name.
  Tools must be possible fully in the browser.
- **Send a pull request**: fixes, new tools, accessibility and translation help are all welcome.

## Before you start

1. Install Node 24 and pnpm, then `pnpm install` and `pnpm dev` (the site runs on http://localhost:3210).
2. Read [docs/TOOL-GUIDE.md](docs/TOOL-GUIDE.md). It covers the tool folder layout, the shared kit, copy rules and
   the tests every tool needs.

## Rules every change follows

- **Nothing is uploaded.** No `fetch` to third parties and no remote fonts. The only third party scripts are the
  two analytics services loaded by the layout (see the privacy page); tools never add their own. Big engines are self
  hosted under `/engines/` and show their size before downloading.
- **Never invent facts.** If copy states a limit, a format detail or a number, it must be true. Prices, rates and
  dates carry their source and date.
- **Copy style.** Plain, friendly sentences in sentence case. No en or em dashes anywhere in source or copy (a test
  checks).
- **Accessible.** Keyboard operable, labelled controls, enough colour contrast. The browser tests run axe.
- **Tested.** Pure logic goes in `logic.ts` with a `logic.test.ts`. User flows get a Playwright test.

## Checks to run

```bash
pnpm test                 # unit tests
pnpm test:e2e             # browser tests (slow; run the spec for your area while working)
pnpm build && pnpm test:dist
```

## Pull requests

- Keep each pull request to one tool or one change.
- Describe what changed and how you tested it. Screenshots help for UI changes.
- By contributing you agree that your contribution is licensed under the AGPL-3.0 (see [LICENSE](LICENSE)).

## Conduct

Be kind and assume good intent. Harassment or personal attacks are not tolerated; maintainers may remove comments or
block accounts that cross that line.
