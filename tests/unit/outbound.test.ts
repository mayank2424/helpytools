import { describe, it, expect } from 'vitest';
import { withRef, LINKS } from '../../src/data/apps';

describe('outbound links', () => {
  it('tags links that leave the site, keeping query and hash', () => {
    expect(withRef('https://mayankbuilds.com')).toBe('https://mayankbuilds.com/?ref=helpytools');
    expect(withRef('https://example.com/a?x=1#top')).toBe('https://example.com/a?x=1&ref=helpytools#top');
    expect(withRef(LINKS.github)).toBe('https://github.com/mayank2424/helpytools?ref=helpytools');
  });
  it('leaves its own pages, existing ref tags and non web links alone', () => {
    expect(withRef('https://helpytools.site/pdf')).toBe('https://helpytools.site/pdf');
    expect(withRef('https://www.helpytools.site/')).toBe('https://www.helpytools.site/');
    expect(withRef('https://a.io/?ref=other')).toBe('https://a.io/?ref=other');
    expect(withRef('/pinned')).toBe('/pinned');
    expect(withRef('mailto:hi@example.com')).toBe('mailto:hi@example.com');
    expect(withRef('blob:https://helpytools.site/abc')).toBe('blob:https://helpytools.site/abc');
  });
});
