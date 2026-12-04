/** Agent Skill validator: SKILL.md frontmatter and folder rules, as documented by Anthropic and the Agent Skills spec. */
import { referencedPaths } from '../claude-md-checker/logic';

export type Status = 'pass' | 'fail' | 'warn' | 'info';
export type RuleSource = 'anthropic' | 'spec' | 'practices';
export interface Check { id: string; status: Status; label: string; detail?: string; source?: RuleSource; items?: string[] }

export const SOURCES: Record<RuleSource, { label: string; href: string }> = {
  anthropic: { label: 'Anthropic: Agent Skills overview', href: 'https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview' },
  spec: { label: 'Agent Skills specification', href: 'https://agentskills.io/specification' },
  practices: { label: 'Anthropic: Skill authoring best practices', href: 'https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices' },
};

export const RULES = { nameMax: 64, descriptionMax: 1024, compatibilityMax: 500, bodyLines: 500, bodyTokens: 5000 };
const KNOWN = new Set(['name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools']);
const RESERVED = ['anthropic', 'claude'];

export interface SkillInput {
  /** Full text of SKILL.md. */
  text: string;
  /** Folder that holds SKILL.md, when a folder was given. */
  dirName?: string;
  /** Every file in the folder, paths relative to it (e.g. "scripts/run.py"). */
  files?: { path: string; size: number }[];
}

export interface SkillReport {
  checks: Check[];
  name?: string;
  description?: string;
  bodyLines: number;
  bodyTokens: number;
  folderBytes?: number;
  fileCount?: number;
  failures: number;
  warnings: number;
}

/** Split "---\nyaml\n---\nbody". Returns null when there is no frontmatter block at the very top. */
export function splitFrontmatter(text: string): { yaml: string; body: string; bodyStartLine: number } | null {
  const t = text.replace(/^﻿/, '');
  const m = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(t);
  if (!m) return null;
  return { yaml: m[1], body: t.slice(m[0].length), bodyStartLine: m[0].split('\n').length };
}

const hasXml = (s: string) => /<\/?[A-Za-z][^>]*>/.test(s);

export function validateSkill(input: SkillInput, loadYaml: (s: string) => unknown): SkillReport {
  const checks: Check[] = [];
  const add = (c: Check) => checks.push(c);
  const fm = splitFrontmatter(input.text);
  let data: Record<string, unknown> | null = null;
  if (!fm) {
    add({ id: 'frontmatter', status: 'fail', label: 'YAML frontmatter at the top', detail: 'SKILL.md must start with a line of three dashes, then YAML with name and description, then another line of three dashes.', source: 'spec' });
  } else {
    let parsed: unknown;
    try { parsed = loadYaml(fm.yaml); } catch (e) {
      add({ id: 'yaml', status: 'fail', label: 'Frontmatter is valid YAML', detail: `The YAML does not parse: ${(e instanceof Error ? e.message : String(e)).split('\n')[0]}`, source: 'spec' });
    }
    if (parsed !== undefined) {
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) add({ id: 'yaml', status: 'fail', label: 'Frontmatter is a set of fields', detail: 'The frontmatter must be YAML fields like name: and description:.', source: 'spec' });
      else { data = parsed as Record<string, unknown>; add({ id: 'yaml', status: 'pass', label: 'YAML frontmatter at the top', source: 'spec' }); }
    }
  }

  let name: string | undefined, description: string | undefined;
  if (data) {
    // name
    const n = data.name;
    if (n === undefined || n === null || n === '') add({ id: 'name', status: 'fail', label: 'name is present', detail: 'name is required.', source: 'anthropic' });
    else if (typeof n !== 'string') add({ id: 'name', status: 'fail', label: 'name is text', detail: `name must be text, not ${Array.isArray(n) ? 'a list' : typeof n}.`, source: 'anthropic' });
    else {
      name = n;
      add({ id: 'name', status: 'pass', label: 'name is present', source: 'anthropic' });
      add(n.length <= RULES.nameMax
        ? { id: 'name-length', status: 'pass', label: `name is ${RULES.nameMax} characters or fewer (${n.length})`, source: 'anthropic' }
        : { id: 'name-length', status: 'fail', label: `name is ${RULES.nameMax} characters or fewer`, detail: `It is ${n.length} characters.`, source: 'anthropic' });
      add(/^[a-z0-9-]+$/.test(n)
        ? { id: 'name-chars', status: 'pass', label: 'name uses only lowercase letters, numbers and hyphens', source: 'anthropic' }
        : { id: 'name-chars', status: 'fail', label: 'name uses only lowercase letters, numbers and hyphens', detail: `Not allowed: ${[...new Set(n.replace(/[a-z0-9-]/g, ''))].map((c) => (c === ' ' ? 'space' : c)).join(' ')}. Try "${suggestName(n)}".`, source: 'anthropic' });
      add(/^-|-$|--/.test(n)
        ? { id: 'name-hyphens', status: 'fail', label: 'name does not start or end with a hyphen or contain two in a row', source: 'spec' }
        : { id: 'name-hyphens', status: 'pass', label: 'name does not start or end with a hyphen or contain two in a row', source: 'spec' });
      const reserved = RESERVED.filter((w) => n.toLowerCase().includes(w));
      add(reserved.length
        ? { id: 'name-reserved', status: 'fail', label: 'name avoids the reserved words anthropic and claude', detail: `It contains "${reserved.join('" and "')}".`, source: 'anthropic' }
        : { id: 'name-reserved', status: 'pass', label: 'name avoids the reserved words anthropic and claude', source: 'anthropic' });
      if (hasXml(n)) add({ id: 'name-xml', status: 'fail', label: 'name has no XML tags', source: 'anthropic' });
      if (input.dirName !== undefined) add(input.dirName === n
        ? { id: 'name-dir', status: 'pass', label: `name matches the folder name (${input.dirName})`, source: 'spec' }
        : { id: 'name-dir', status: 'fail', label: 'name matches the folder name', detail: `The folder is "${input.dirName}" but name is "${n}".`, source: 'spec' });
    }
    // description
    const d = data.description;
    if (d === undefined || d === null || (typeof d === 'string' && !d.trim())) add({ id: 'description', status: 'fail', label: 'description is present and not empty', detail: 'description is required. It is how the agent decides when to use the skill.', source: 'anthropic' });
    else if (typeof d !== 'string') add({ id: 'description', status: 'fail', label: 'description is text', detail: `description must be text, not ${Array.isArray(d) ? 'a list' : typeof d}.`, source: 'anthropic' });
    else {
      description = d.trim();
      add({ id: 'description', status: 'pass', label: 'description is present and not empty', source: 'anthropic' });
      add(d.length <= RULES.descriptionMax
        ? { id: 'description-length', status: 'pass', label: `description is ${RULES.descriptionMax.toLocaleString('en-US')} characters or fewer (${d.length})`, source: 'anthropic' }
        : { id: 'description-length', status: 'fail', label: `description is ${RULES.descriptionMax.toLocaleString('en-US')} characters or fewer`, detail: `It is ${d.length.toLocaleString('en-US')} characters.`, source: 'anthropic' });
      add(hasXml(d)
        ? { id: 'description-xml', status: 'fail', label: 'description has no XML tags', detail: 'Remove tags like <example>.', source: 'anthropic' }
        : { id: 'description-xml', status: 'pass', label: 'description has no XML tags', source: 'anthropic' });
      for (const hint of descriptionHints(description)) add(hint);
    }
    // optional fields
    if ('compatibility' in data) {
      const c = data.compatibility;
      add(typeof c === 'string' && c.length >= 1 && c.length <= RULES.compatibilityMax
        ? { id: 'compatibility', status: 'pass', label: `compatibility is 1 to ${RULES.compatibilityMax} characters`, source: 'spec' }
        : { id: 'compatibility', status: 'fail', label: `compatibility is 1 to ${RULES.compatibilityMax} characters of text`, source: 'spec' });
    }
    if ('metadata' in data) {
      const m = data.metadata;
      const ok = typeof m === 'object' && m !== null && !Array.isArray(m) && Object.values(m).every((v) => typeof v === 'string');
      add(ok ? { id: 'metadata', status: 'pass', label: 'metadata maps names to text values', source: 'spec' }
        : { id: 'metadata', status: 'fail', label: 'metadata maps names to text values', detail: 'Each metadata value must be text. Quote numbers and dates, for example version: "1.0".', source: 'spec' });
    }
    if ('allowed-tools' in data) {
      add(typeof data['allowed-tools'] === 'string'
        ? { id: 'allowed-tools', status: 'pass', label: 'allowed-tools is a space-separated list', source: 'spec' }
        : { id: 'allowed-tools', status: 'warn', label: 'allowed-tools is a space-separated list', detail: 'The spec describes allowed-tools as one line of tool names separated by spaces. Some tools also accept a YAML list. The field is marked experimental.', source: 'spec' });
    }
    if ('license' in data && typeof data.license !== 'string') add({ id: 'license', status: 'fail', label: 'license is text', source: 'spec' });
    const unknown = Object.keys(data).filter((k) => !KNOWN.has(k));
    if (unknown.length) add({ id: 'unknown-fields', status: 'info', label: `Fields outside the spec: ${unknown.join(', ')}`, detail: 'The Agent Skills spec defines name, description, license, compatibility, metadata and allowed-tools. Some agents read extra fields of their own; others ignore them.', source: 'spec' });
  }

  // Body.
  const body = fm ? fm.body : input.text;
  const bodyLines = body.trim() ? body.replace(/\s+$/, '').split('\n').length : 0;
  const bodyTokens = Math.ceil(body.length / 4);
  if (fm && !body.trim()) add({ id: 'body', status: 'warn', label: 'Instructions below the frontmatter', detail: 'The body is empty. Add the steps the agent should follow once the skill is in use.', source: 'spec' });
  else if (fm) {
    add(bodyLines <= RULES.bodyLines
      ? { id: 'body-lines', status: 'pass', label: `Body under ${RULES.bodyLines} lines (${bodyLines})`, source: 'practices' }
      : { id: 'body-lines', status: 'warn', label: `Body under ${RULES.bodyLines} lines`, detail: `It is ${bodyLines} lines. Move detail into separate files the skill links to; they load only when needed.`, source: 'practices' });
    add(bodyTokens <= RULES.bodyTokens
      ? { id: 'body-tokens', status: 'pass', label: `Body under about ${RULES.bodyTokens.toLocaleString('en-US')} tokens (about ${bodyTokens.toLocaleString('en-US')})`, source: 'spec' }
      : { id: 'body-tokens', status: 'warn', label: `Body under about ${RULES.bodyTokens.toLocaleString('en-US')} tokens`, detail: `About ${bodyTokens.toLocaleString('en-US')} tokens (estimated at 4 characters per token). The spec recommends under 5,000.`, source: 'spec' });
  }

  // Referenced files.
  const refs = referencedPaths(body).filter((p) => !p.startsWith('/') && !p.startsWith('~'));
  if (refs.length && input.files) {
    const have = new Set(input.files.map((f) => f.path.replace(/^\.\//, '')));
    const missing = refs.filter((r) => { const p = r.replace(/^\.\//, '').replace(/\/$/, ''); return !have.has(p) && ![...have].some((x) => x.startsWith(`${p}/`)); });
    add(missing.length
      ? { id: 'refs', status: 'fail', label: 'Every file the skill mentions is in the folder', detail: `${missing.length} of ${refs.length} not found in the folder.`, items: missing, source: 'spec' }
      : { id: 'refs', status: 'pass', label: `Every file the skill mentions is in the folder (${refs.length})`, items: refs, source: 'spec' });
  } else if (refs.length) {
    add({ id: 'refs', status: 'info', label: `Mentions ${refs.length} ${refs.length === 1 ? 'file' : 'files'}`, detail: 'Choose the whole skill folder to check they exist.', items: refs });
  }

  let folderBytes: number | undefined, fileCount: number | undefined;
  if (input.files) {
    folderBytes = input.files.reduce((n, f) => n + f.size, 0);
    fileCount = input.files.length;
    const hidden = input.files.filter((f) => /(^|\/)\.DS_Store$/.test(f.path));
    if (hidden.length) add({ id: 'ds-store', status: 'info', label: 'The folder has .DS_Store files', detail: 'Finder adds these. Leave them out when you zip or publish the skill.', items: hidden.map((f) => f.path) });
  }
  return { checks, name, description, bodyLines, bodyTokens, folderBytes, fileCount,
    failures: checks.filter((c) => c.status === 'fail').length, warnings: checks.filter((c) => c.status === 'warn').length };
}

/** Quality hints for the description (best practices, not rules). */
export function descriptionHints(d: string): Check[] {
  const out: Check[] = [];
  if (!/\b(when|whenever|use (?:it|this) (?:for|to)|use for|trigger)\b/i.test(d)) out.push({ id: 'hint-when', status: 'warn', label: 'description says when to use the skill', detail: 'Anthropic recommends saying both what the skill does and when to use it, for example "Use when the user asks for ...". The agent picks skills from this text.', source: 'practices' });
  if (/^\s*(i|i'm|i am|you|we)\b/i.test(d) || /\b(i can|you can|i will|i'll)\b/i.test(d)) out.push({ id: 'hint-person', status: 'warn', label: 'description is written in the third person', detail: 'Write "Extracts text from PDFs", not "I can help you" or "You can use this".', source: 'practices' });
  if (d.length < 40) out.push({ id: 'hint-short', status: 'warn', label: 'description is specific enough', detail: `At ${d.length} characters it is probably too short to tell the agent when this skill fits. Name the tasks, file types or keywords.`, source: 'practices' });
  if (/\b(helps? with|various|stuff|things|misc)\b/i.test(d)) out.push({ id: 'hint-vague', status: 'warn', label: 'description avoids vague words', detail: 'Words like "helps with", "various" or "things" do not tell the agent when to choose this skill.', source: 'practices' });
  return out;
}

/** "My PDF Skill!" -> "my-pdf-skill". */
export function suggestName(n: string): string {
  return n.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/-{2,}/g, '-').slice(0, 64) || 'my-skill';
}
