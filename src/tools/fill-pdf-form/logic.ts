/** Form field model shared by the page and the worker. Pure logic. */
export type FieldKind = 'text' | 'checkbox' | 'radio' | 'dropdown' | 'list' | 'other';

export interface FieldInfo {
  name: string; kind: FieldKind; value: string | boolean | string[];
  options?: string[]; multiline?: boolean; readOnly?: boolean; maxLength?: number; multiple?: boolean;
}

/** Readable label from a field name: "applicant.full_name" -> "Applicant full name". */
export function fieldLabel(name: string): string {
  const s = name.replace(/\[\d+\]/g, '').replace(/[._]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim();
  return s ? s[0].toUpperCase() + s.slice(1) : name;
}

/** Only changed values are sent back. */
export function changedValues(fields: FieldInfo[], current: Record<string, FieldInfo['value']>): Record<string, FieldInfo['value']> {
  const out: Record<string, FieldInfo['value']> = {};
  for (const f of fields) {
    const v = current[f.name];
    if (v === undefined) continue;
    if (JSON.stringify(v) !== JSON.stringify(f.value)) out[f.name] = v;
  }
  return out;
}
