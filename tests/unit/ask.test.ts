import { describe, it, expect } from 'vitest';
import { suggest, packFor } from '../../src/kit/ask-logic';
import { clientIndex } from '../../src/tools/registry';

const tools = clientIndex();
const top = (q: string, files?: { name: string; type?: string }[]) => suggest(q, tools, { files, priority: [] }).map((t) => t.s);

describe('Ask Helpy matching', () => {
  it('understands plain requests', () => {
    expect(top('make this pdf smaller')[0]).toBe('compress-pdf');
    expect(top('combine my pdfs into one')).toContain('merge-pdf');
    expect(top('remove the background from a photo')[0]).toBe('remove-background');
    expect(top('turn heic into jpg')[0]).toBe('heic-to-jpg');
    expect(top('cut a video')).toContain('trim-video');
    expect(top('how many words is my essay')).toContain('word-counter');
  });
  it('only offers tools that can open the dropped file', () => {
    const r = top('smaller', [{ name: 'notes.pdf', type: 'application/pdf' }]);
    expect(r[0]).toBe('compress-pdf');
    expect(r).not.toContain('compress-image');
  });
  it('with a file and no words, lists tools for that file', () => {
    expect(top('', [{ name: 'IMG_1.heic', type: 'image/heic' }])).toContain('heic-to-jpg');
  });
  it('returns nothing for gibberish', () => {
    expect(top('qwzx plorb')).toEqual([]);
  });
  it('spots a student pack', () => {
    expect(packFor('I need to submit my assignment')?.id).toBe('assignment');
    expect(packFor('photo for a passport form')?.id).toBe('form-photo');
    expect(packFor('compress a png')).toBeNull();
  });
});

import { roleFor, asksForToolkit } from '../../src/kit/ask-logic';
import { TOOLS as ALL_FOR_ROLES } from '../../src/tools/registry';

describe('ask helpy: professions and the newer tools', () => {
  const index = ALL_FOR_ROLES.filter((t) => !t.hidden).map((t) => ({ s: t.slug, n: t.name, c: t.category, d: t.summary, k: t.keywords, a: t.accepts, o: t.outputs }));
  const first = (q: string) => suggest(q, index as never, { priority: [] })[0]?.s;
  it('spots a profession and whether the whole toolkit is wanted', () => {
    expect(roleFor('I am a designer, what can I use?')?.id).toBe('designers');
    expect(roleFor('tools for filmmakers')?.id).toBe('filmmakers');
    expect(roleFor('make my pdf smaller')).toBeNull();
    expect(asksForToolkit('I am a designer, what can I use?')).toBe(true);
    expect(asksForToolkit('trim a video')).toBe(false);
  });
  it('finds the newer tools from plain words', () => {
    expect(first('split my long post into a thread')).toBe('thread-splitter');
    expect(first('compare two json files')).toBe('json-diff');
    expect(first('add up timecode for my clips')).toBe('timecode-calculator');
    expect(first('make a picture of my code snippet')).toBe('code-to-image');
    expect(first('font sizes type scale')).toBe('type-scale');
  });
});
