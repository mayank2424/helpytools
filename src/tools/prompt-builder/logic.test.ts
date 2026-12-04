import { describe, it, expect } from 'vitest';
import { extractVars, fill, render, toJson, fromJson, type Sections } from './logic';

const s: Sections = { role: 'You are a {{tone}} editor.', task: 'Rewrite {{ text }}.', context: '', examples: '', constraints: 'Keep {{tone}}.', output: 'Plain text.' };

describe('variables', () => {
  it('extracts names in order without repeats', () => {
    expect(extractVars(s.role, s.task, s.constraints)).toEqual(['tone', 'text']);
    expect(extractVars('{{a.b}} {{ c-d }} {{1bad}} {{}}')).toEqual(['a.b', 'c-d']);
  });
  it('fills known values and keeps unknown ones', () => {
    expect(fill('Hi {{name}}, {{ day }} {{x}}', { name: 'Asha', day: '' })).toBe('Hi Asha,  {{x}}');
  });
});

describe('render', () => {
  it('renders Markdown, XML and plain text, skipping empty sections', () => {
    expect(render(s, 'markdown')).toBe('You are a {{tone}} editor.\n\n## Task\n\nRewrite {{ text }}.\n\n## Constraints\n\nKeep {{tone}}.\n\n## Output format\n\nPlain text.\n');
    expect(render(s, 'xml')).toBe('You are a {{tone}} editor.\n\n<task>\nRewrite {{ text }}.\n</task>\n\n<constraints>\nKeep {{tone}}.\n</constraints>\n\n<output_format>\nPlain text.\n</output_format>\n');
    expect(render({ ...s, role: '', constraints: '', output: '' }, 'plain')).toBe('Task:\nRewrite {{ text }}.\n');
    expect(render({ role: '', task: '', context: '', examples: '', constraints: '', output: '' }, 'plain')).toBe('');
  });
  it('round-trips JSON', () => {
    const j = toJson(s, 'xml', { tone: 'calm', text: 'this' });
    expect(JSON.parse(j).prompt).toContain('You are a calm editor.');
    expect(JSON.parse(j).variables).toEqual({ tone: 'calm', text: 'this' });
    expect(fromJson(j)).toEqual({ sections: s, format: 'xml', variables: { tone: 'calm', text: 'this' } });
    expect(fromJson('[1]')).toBe(null);
    expect(fromJson('nope')).toBe(null);
  });
});
