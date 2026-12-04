# Deploying HelpyTools

HelpyTools is a static Astro site served by one Cloudflare Worker with static assets (see `wrangler.jsonc`). The
Worker adds security headers and the Content Security Policy, counts daily page totals in D1 and stores launch list
emails. There is no other backend.

## One-time setup

1. **Cloudflare account** with Workers enabled.
2. **D1 database**:
   ```bash
   npx wrangler d1 create helpytools
   ```
   Put the printed `database_id` into `wrangler.jsonc` (it is a placeholder of zeros in the repo), then create the
   tables:
   ```bash
   npx wrangler d1 execute helpytools --remote --file worker/schema.sql
   ```
3. **Domain**: add `helpytools.site` to Cloudflare, then add a custom domain route for the `helpytools` Worker (in
   the dashboard under Workers, Settings, Domains and routes, or with a `routes` entry in `wrangler.jsonc`).

## Each release

```bash
pnpm install --frozen-lockfile
pnpm test
pnpm build            # copies engines, builds the site, splits big files, makes OG images
pnpm test:dist        # checks the built site (sizes, headers, no third party requests)
npx wrangler deploy
```

Then open the site and check: the home page, one tool from each section, the HTML viewer preview, and that the
browser console shows no CSP errors.

## Continuous deployment (planned)

The GitHub Actions workflow in `.github/workflows/ci.yml` runs the unit tests and a build on every push and pull
request. To deploy automatically from `main`:

1. Create a Cloudflare API token with the "Edit Cloudflare Workers" template plus D1 edit permission.
2. Add it to the repository secrets as `CLOUDFLARE_API_TOKEN`, and the account id as `CLOUDFLARE_ACCOUNT_ID`.
3. Add a deploy job that runs after the checks on `main` and calls `npx wrangler deploy`.

Keep the real `database_id` out of the public repo by passing it at deploy time, or accept that a D1 id is not a
secret on its own (it is useless without an API token).

## Rollback

Cloudflare keeps earlier Worker versions. Roll back from the dashboard (Workers, helpytools, Deployments) or with:

```bash
npx wrangler rollback
```

## Notes

- Large engine files (MuPDF, FFmpeg, OCR and speech models) are copied into `dist/engines/` by the build and served
  as static assets. Check Cloudflare's per file asset size limit when adding a new engine; `scripts/postbuild.mjs`
  splits big files.
- The service worker only registers in production builds, so test offline behaviour with `pnpm preview`, not
  `pnpm dev`.
