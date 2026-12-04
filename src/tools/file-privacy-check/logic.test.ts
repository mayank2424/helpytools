import { describe, it, expect } from 'vitest';
import { classify, officeReport, odfReport, imageReport, pdfReport, mediaReport, xmlText, cleanerFor, riskCount } from './logic';

const bytes = (s: string) => new Uint8Array([...s].map((c) => c.charCodeAt(0)));

describe('file privacy check', () => {
  it('classifies by magic bytes', () => {
    expect(classify(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])).format).toBe('JPEG image');
    expect(classify(bytes('%PDF-1.7')).kind).toBe('pdf');
    expect(classify(bytes('PK\x03\x04')).kind).toBe('zip');
    expect(classify(bytes('\x00\x00\x00\x18ftypheic')).format).toBe('HEIC image');
    expect(classify(bytes('\x00\x00\x00\x18ftypM4A ')).format).toBe('MPEG-4 audio');
    expect(classify(bytes('ID3\x04')).format).toBe('MP3 audio');
    expect(classify(bytes('hello')).kind).toBe('unknown');
  });

  it('reads Office core.xml, app.xml, comments and tracked changes', () => {
    const g = officeReport({
      'docProps/core.xml': '<cp:coreProperties><dc:creator>Asha Rao</dc:creator><cp:lastModifiedBy>Li Wei</cp:lastModifiedBy><dc:title>Q3 plan &amp; budget</dc:title><dcterms:created xsi:type="dcterms:W3CDTF">2026-01-02T03:04:05Z</dcterms:created></cp:coreProperties>',
      'docProps/app.xml': '<Properties><Company>Acme Ltd</Company><TotalTime>42</TotalTime><Application>Microsoft Office Word</Application><AppVersion>16.0000</AppVersion></Properties>',
      'word/comments.xml': '<w:comments><w:comment w:id="0" w:author="Asha Rao"><w:p/></w:comment><w:comment w:id="1" w:author="Sam"></w:comment></w:comments>',
      'word/document.xml': '<w:body><w:ins w:id="1" w:author="Li Wei"/><w:del w:id="2" w:author="Li Wei"/></w:body>',
    });
    const flat = Object.fromEntries(g.flatMap((x) => x.items.map((i) => [i.label, i.value])));
    expect(flat).toMatchObject({
      Author: 'Asha Rao', 'Last saved by': 'Li Wei', Company: 'Acme Ltd', Title: 'Q3 plan & budget', Created: '2026-01-02T03:04:05Z',
      'Total editing time': '42 minutes', 'Made with': 'Microsoft Office Word 16.0000', Comments: '2', 'Comment authors': 'Asha Rao, Sam',
      'Tracked changes': '1 insertions, 1 deletions still in the file', 'Change authors': 'Li Wei',
    });
    expect(riskCount(g)).toBe(7);
  });

  it('reads ODF, image, PDF and media fields', () => {
    expect(odfReport('<meta:initial-creator>Ana</meta:initial-creator><meta:generator>LibreOffice/24.2</meta:generator>')[0].items.map((i) => i.value)).toEqual(['Ana', 'LibreOffice/24.2']);
    const img = imageReport({ latitude: 51.5007, longitude: -0.1246, Make: 'Apple', Model: 'iPhone 15', DateTimeOriginal: new Date('2026-05-01T10:00:00Z'), BodySerialNumber: 'X123' });
    expect(img[0].items[0]).toEqual({ label: 'GPS position', value: '51.500700, -0.124600', risk: 'high' });
    expect(img[1].items.map((i) => i.value)).toEqual(['Apple iPhone 15', 'X123', '2026-05-01 10:00:00 UTC']);
    expect(pdfReport({ encrypted: false, author: 'Asha', producer: 'pdf-lib', xmp: true })[0].items[0].value).toBe('Asha');
    const m = mediaReport({ title: 'Demo', artist: 'Band', images: [{}], raw: { TSSE: 'Lavf61', '©xyz': '+51.5007-000.1246/' } });
    expect(m[0].items.map((i) => i.label)).toEqual(['Title', 'Artist', 'Embedded pictures']);
    expect(m[1].items.find((i) => i.label === '©xyz')!.risk).toBe('high');
    expect(xmlText('<x:a b="1">  hi <i>there</i> </x:a>', 'a')).toBe('hi there');
    expect(cleanerFor('image', 'JPEG image')!.slug).toBe('remove-exif');
    expect(cleanerFor('pdf', 'PDF document')!.slug).toBe('pdf-metadata');
    expect(cleanerFor('office', 'Word document')).toBeUndefined();
  });
});
