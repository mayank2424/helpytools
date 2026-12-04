import { TOOLS } from '../tools/registry';
import { CATEGORIES } from '../tools/categories';

import { SITE as BRAND } from '../data/site';
const SITE = BRAND.url;

/** llms.txt: a plain index of every tool for language models and agents. */
export const GET = () => {
  const sections = CATEGORIES.map((c) => {
    const tools = TOOLS.filter((t) => t.category === c.id);
    if (!tools.length) return '';
    return `## ${c.name}\n\n${tools.map((t) => `- [${t.name}](${SITE}/${t.slug}): ${t.summary}`).join('\n')}\n`;
  }).filter(Boolean);
  const body = `# ${BRAND.name}

> Free tools for PDFs, images, video, audio, text, code and everyday jobs. Every tool runs in the browser on the user's own device: files are never uploaded, there is no sign up, and the source is public under the AGPL.

Each tool lives at ${SITE}/<slug>. Tools can be chained: ${SITE}/chain?steps=<slug>,<slug> opens a recipe that passes files from one step to the next.

${sections.join('\n')}
## About

- [Privacy](${SITE}/privacy): how ${BRAND.name} keeps files on the device and what the site counts.
- Made by Mayank Gupta (@mayank0324 on X).
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
