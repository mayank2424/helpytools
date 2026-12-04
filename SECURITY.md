# Security policy

HelpyTools processes files in the visitor's browser and promises that nothing is uploaded. Anything that breaks that
promise is a security issue, as is anything that lets one site or file run code it should not.

## What to report

- A tool or page sending file contents, text or identifiers to any server.
- A way around the Content Security Policy set by the Worker (`worker/headers.ts`).
- Script injection through file names, file contents, URLs or the HTML viewer's preview (which must stay sandboxed,
  with scripts off unless the user turns them on).
- Problems in the Worker endpoints (`worker/index.ts`), such as the launch list form.

## How to report

Please use GitHub's private vulnerability reporting on this repository ("Security" tab, then "Report a
vulnerability"). Do not open a public issue for security problems.

Include the affected address or file, steps to reproduce, and the impact you expect. You will get a reply as soon as
possible, and credit in the fix if you would like it.

## Supported versions

Only the live site and the `main` branch are supported.
