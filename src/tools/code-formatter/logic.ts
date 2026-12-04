/** Code formatting with Prettier's standalone build. Parsers and plugins are loaded only when needed. */

export type Lang = 'html' | 'css' | 'scss' | 'javascript' | 'typescript' | 'json' | 'markdown' | 'yaml';

export const LANGS: { value: Lang; label: string; ext: string; mime: string }[] = [
  { value: 'javascript', label: 'JavaScript', ext: 'js', mime: 'text/javascript' },
  { value: 'typescript', label: 'TypeScript', ext: 'ts', mime: 'text/plain' },
  { value: 'html', label: 'HTML', ext: 'html', mime: 'text/html' },
  { value: 'css', label: 'CSS', ext: 'css', mime: 'text/css' },
  { value: 'scss', label: 'SCSS', ext: 'scss', mime: 'text/plain' },
  { value: 'json', label: 'JSON', ext: 'json', mime: 'application/json' },
  { value: 'markdown', label: 'Markdown', ext: 'md', mime: 'text/markdown' },
  { value: 'yaml', label: 'YAML', ext: 'yaml', mime: 'application/yaml' },
];

const BY_EXT: Record<string, Lang> = {
  js: 'javascript', mjs: 'javascript', cjs: 'javascript', jsx: 'javascript', ts: 'typescript', tsx: 'typescript', mts: 'typescript',
  html: 'html', htm: 'html', css: 'css', scss: 'scss', json: 'json', md: 'markdown', markdown: 'markdown', yml: 'yaml', yaml: 'yaml',
};
export const langForExt = (ext: string): Lang | undefined => BY_EXT[ext.toLowerCase()];

export interface FormatOptions { printWidth: number; indent: '2' | '4' | 'tab'; semi: boolean; singleQuote: boolean }

const PARSER: Record<Lang, string> = { javascript: 'babel', typescript: 'typescript', html: 'html', css: 'css', scss: 'scss', json: 'json', markdown: 'markdown', yaml: 'yaml' };

async function pluginsFor(lang: Lang) {
  const load = {
    babel: () => import('prettier/plugins/babel'), estree: () => import('prettier/plugins/estree'), ts: () => import('prettier/plugins/typescript'),
    postcss: () => import('prettier/plugins/postcss'), html: () => import('prettier/plugins/html'), md: () => import('prettier/plugins/markdown'), yaml: () => import('prettier/plugins/yaml'),
  };
  const need: (keyof typeof load)[] = {
    javascript: ['babel', 'estree'], json: ['babel', 'estree'], typescript: ['ts', 'estree'], css: ['postcss'], scss: ['postcss'],
    // HTML formats inline <script> and <style> too, so it needs those parsers.
    html: ['html', 'babel', 'estree', 'postcss'], markdown: ['md', 'babel', 'estree', 'postcss', 'html', 'yaml'], yaml: ['yaml'],
  }[lang] as (keyof typeof load)[];
  return Promise.all(need.map((k) => load[k]()));
}

export interface FormatError { message: string; line?: number; column?: number }

export async function formatCode(code: string, lang: Lang, o: FormatOptions): Promise<string> {
  const [prettier, plugins] = await Promise.all([import('prettier/standalone'), pluginsFor(lang)]);
  return prettier.format(code, {
    parser: PARSER[lang],
    plugins: plugins as never,
    printWidth: o.printWidth,
    tabWidth: o.indent === 'tab' ? 2 : Number(o.indent),
    useTabs: o.indent === 'tab',
    semi: o.semi,
    singleQuote: o.singleQuote,
  });
}

/** One plain sentence from a Prettier parse error. */
export function explainError(e: unknown): FormatError {
  const err = e as { message?: string; loc?: { start?: { line: number; column: number } } };
  const raw = String(err?.message || e).split('\n')[0].replace(/\s*\(\d+:\d+\)\s*$/, '').trim();
  const line = err?.loc?.start?.line;
  const column = err?.loc?.start?.column;
  const where = line ? `Line ${line}${column !== undefined ? `, column ${column}` : ''}: ` : '';
  return { message: `${where}${raw || 'this code could not be parsed'}.`.replace(/\.\.$/, '.'), line, column };
}
