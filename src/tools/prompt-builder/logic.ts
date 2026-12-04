/** Prompt builder logic (no DOM): {{variables}}, filling and rendering. Shared with prompt-template-filler. */

/** {{ name }} with letters, digits, _, - and dots. */
export const VAR_RE = /\{\{\s*([A-Za-z_][\w.-]*)\s*\}\}/g;

/** Variable names in order of first use, without repeats. */
export function extractVars(...texts: string[]): string[] {
  const seen: string[] = [];
  for (const t of texts) for (const m of t.matchAll(VAR_RE)) if (!seen.includes(m[1])) seen.push(m[1]);
  return seen;
}

/** Replace {{name}} with values. Names with no value (undefined) stay as they are. */
export function fill(text: string, values: Record<string, string | undefined>): string {
  return text.replace(VAR_RE, (all, name: string) => (values[name] !== undefined ? values[name]! : all));
}

export interface Sections { role: string; task: string; context: string; examples: string; constraints: string; output: string }
export type PromptFormat = 'markdown' | 'xml' | 'plain';

export const SECTION_LABELS: Record<keyof Sections, { title: string; tag: string }> = {
  role: { title: 'Role', tag: 'role' },
  task: { title: 'Task', tag: 'task' },
  context: { title: 'Context', tag: 'context' },
  examples: { title: 'Examples', tag: 'examples' },
  constraints: { title: 'Constraints', tag: 'constraints' },
  output: { title: 'Output format', tag: 'output_format' },
};

const ORDER: (keyof Sections)[] = ['role', 'task', 'context', 'examples', 'constraints', 'output'];

/** Assemble the prompt. The role becomes the opening line; empty sections are left out. */
export function render(s: Sections, format: PromptFormat): string {
  const parts: string[] = [];
  for (const k of ORDER) {
    const body = s[k].trim();
    if (!body) continue;
    const { title, tag } = SECTION_LABELS[k];
    if (k === 'role') { parts.push(body); continue; }
    if (format === 'xml') parts.push(`<${tag}>\n${body}\n</${tag}>`);
    else if (format === 'markdown') parts.push(`## ${title}\n\n${body}`);
    else parts.push(`${title}:\n${body}`);
  }
  return parts.join('\n\n') + (parts.length ? '\n' : '');
}

/** JSON export: the sections, variables with their values and the rendered prompt. */
export function toJson(s: Sections, format: PromptFormat, values: Record<string, string>): string {
  const vars = extractVars(...ORDER.map((k) => s[k]));
  return JSON.stringify({ format, sections: s, variables: Object.fromEntries(vars.map((v) => [v, values[v] ?? ''])), prompt: fill(render(s, format), values) }, null, 2) + '\n';
}

/** Read a JSON export back. Returns null when it is not one. */
export function fromJson(text: string): { sections: Sections; format: PromptFormat; variables: Record<string, string> } | null {
  try {
    const o = JSON.parse(text) as { sections?: Partial<Sections>; format?: string; variables?: Record<string, unknown> };
    if (!o || typeof o !== 'object' || !o.sections || typeof o.sections !== 'object') return null;
    const sections = Object.fromEntries(ORDER.map((k) => [k, typeof o.sections![k] === 'string' ? o.sections![k] : ''])) as unknown as Sections;
    const format = (['markdown', 'xml', 'plain'].includes(o.format || '') ? o.format : 'markdown') as PromptFormat;
    const variables = Object.fromEntries(Object.entries(o.variables || {}).map(([k, v]) => [k, String(v ?? '')]));
    return { sections, format, variables };
  } catch { return null; }
}
