import type { CategoryId } from '../tools/categories';

export type RelatedApp = 'soundlane' | 'unwrap' | 'copse' | 'tidzy' | 'cleaner';

export interface ToolMeta {
  /** URL slug, kebab-case, unique across the site, e.g. "merge-pdf". */
  slug: string;
  /** Day the tool was added to HelpyTools (YYYY-MM-DD), for "Recently added". */
  added?: string;
  /** Display name, sentence case, e.g. "Merge PDFs". */
  name: string;
  category: CategoryId;
  /** One sentence, specific to this tool. Used as the page description. */
  summary: string;
  /** Search synonyms for the palette ("shrink", "combine", "heic"). */
  keywords: string[];
  /** Accepted inputs: mime types ("application/pdf", "image/*") or extensions (".heic"). Omit for tools without files. */
  accepts?: string[];
  /** Output mime types this tool produces, used for "Send to". */
  outputs?: string[];
  wave: 1 | 2 | 3;
  /** Heavy engine this tool downloads on first use. */
  engine?: { name: string; approxMB: number };
  related?: RelatedApp;
  /** Three short how-to steps, specific to this tool. */
  steps: [string, string, string];
  /** Two to four real questions with real answers. */
  faq: { q: string; a: string }[];
  /** Browser needs, e.g. { needs: 'showDirectoryPicker', note: 'Fastest in Chrome and Edge.' } */
  browsers?: { needs: string; note: string };
  /** Hide from listings (internal demo tool). */
  hidden?: boolean;
  /**
   * Preset page: mount another tool's UI (its slug) with starting settings, for one search intent such as
   * "jpg to png". The folder then has only meta.ts. The base tool reads ctx.preset in mount().
   */
  base?: string;
  /** Starting settings for the base tool. Keys and values are defined by the base tool (see its ui.ts PRESET doc). */
  preset?: Record<string, string | number | boolean>;
}

export interface StatementLine { label: string; value: string }

export interface StatementData {
  title: string;
  lines: StatementLine[];
  total?: StatementLine;
  note?: string;
}

export interface ToolResult {
  files: File[];
  /** Short human summary shown above the downloads, e.g. "3 files, 2.1 MB saved". */
  summary?: string;
}

export interface ToolContext {
  meta: ToolMeta;
  /** Files handed over from the tray or a chain step. */
  initialFiles: File[];
  /** Publish output files: download bar, Send to, tray. */
  emitResult(result: ToolResult): void;
  /** Print the statement for this job. */
  statement(data: StatementData): void;
  /** Show a user-facing error in the tool's error region (clears with null). */
  error(message: string | null): void;
  /** Clear any previous result and statement. */
  reset(): void;
  /** Starting settings when this page is a preset of the tool (meta.preset), otherwise an empty object. */
  preset: Record<string, string | number | boolean>;
}

export type MountFn = (root: HTMLElement, ctx: ToolContext) => void | (() => void);
