/**
 * Builds a small, valid Word .docx from scratch (raw OOXML zipped with fflate). Used for "Try an example"
 * and by scripts/fixtures/text.mts to make the test fixture.
 */
import { zipSync, strToU8 } from 'fflate';

export type Run = string | { text: string; bold?: boolean; italic?: boolean; link?: string };
export type Block =
  | { h: 1 | 2 | 3; text: string }
  | { p: Run[] }
  | { list: 'bullet' | 'number'; items: string[] }
  | { table: string[][] }
  | { image: Uint8Array; alt: string; width: number; height: number };

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';

/** An 8 by 8 amber PNG. */
export const TINY_PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGN4ucgaK2IYWhIAhNxxgbcUVc8AAAAASUVORK5CYII='), (c) => c.charCodeAt(0));

export function buildDocx(blocks: Block[]): Uint8Array {
  const rels: string[] = [];
  const media: Record<string, Uint8Array> = {};
  let rid = 10;
  const run = (r: Run) => {
    const t = typeof r === 'string' ? { text: r } : r;
    const pr = `${t.bold ? '<w:b/>' : ''}${t.italic ? '<w:i/>' : ''}${t.link ? '<w:rStyle w:val="Hyperlink"/>' : ''}`;
    const x = `<w:r>${pr ? `<w:rPr>${pr}</w:rPr>` : ''}<w:t xml:space="preserve">${esc(t.text)}</w:t></w:r>`;
    if (!t.link) return x;
    const id = `rId${rid++}`;
    rels.push(`<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${esc(t.link)}" TargetMode="External"/>`);
    return `<w:hyperlink r:id="${id}">${x}</w:hyperlink>`;
  };
  const body = blocks.map((b) => {
    if ('text' in b) return `<w:p><w:pPr><w:pStyle w:val="Heading${b.h}"/></w:pPr>${run(b.text)}</w:p>`;
    if ('p' in b) return `<w:p>${b.p.map(run).join('')}</w:p>`;
    if ('list' in b) return b.items.map((it) => `<w:p><w:pPr><w:pStyle w:val="ListParagraph"/><w:numPr><w:ilvl w:val="0"/><w:numId w:val="${b.list === 'bullet' ? 1 : 2}"/></w:numPr></w:pPr>${run(it)}</w:p>`).join('');
    if ('table' in b) {
      const rows = b.table.map((r) => `<w:tr>${r.map((c) => `<w:tc><w:tcPr><w:tcW w:w="2400" w:type="dxa"/></w:tcPr><w:p>${run(c)}</w:p></w:tc>`).join('')}</w:tr>`).join('');
      return `<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="0" w:type="auto"/></w:tblPr><w:tblGrid>${b.table[0].map(() => '<w:gridCol w:w="2400"/>').join('')}</w:tblGrid>${rows}</w:tbl>`;
    }
    const id = `rId${rid++}`;
    const n = Object.keys(media).length + 1;
    media[`word/media/image${n}.png`] = b.image;
    rels.push(`<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image${n}.png"/>`);
    const cx = b.width * 9525; const cy = b.height * 9525;
    return `<w:p><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${n}" name="Picture ${n}" descr="${esc(b.alt)}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${n}" name="image${n}.png" descr="${esc(b.alt)}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
  }).join('');

  const files: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/></Types>`),
    '_rels/.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`),
    'word/_rels/document.xml.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>${rels.join('')}</Relationships>`),
    'word/styles.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${W}><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>${[1, 2, 3].map((i) => `<w:style w:type="paragraph" w:styleId="Heading${i}"><w:name w:val="heading ${i}"/><w:basedOn w:val="Normal"/></w:style>`).join('')}<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/></w:style><w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/></w:style><w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/></w:style></w:styles>`),
    'word/numbering.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering ${W}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/></w:lvl></w:abstractNum><w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num></w:numbering>`),
    'word/document.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W}><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`),
    ...media,
  };
  return zipSync(files, { level: 6 });
}

export const SAMPLE_BLOCKS: Block[] = [
  { h: 1, text: 'Quarterly update' },
  { p: ['Sales grew ', { text: '12 percent', bold: true }, ' this quarter, led by the ', { text: 'new subscription plan', italic: true }, '.'] },
  { h: 2, text: 'Highlights' },
  { list: 'bullet', items: ['Two new markets opened', 'Support response under one hour'] },
  { h: 2, text: 'Next steps' },
  { list: 'number', items: ['Hire two engineers', 'Launch the mobile app'] },
  { table: [['Region', 'Revenue'], ['Europe', '1.2 M'], ['Asia', '0.9 M']] },
  { p: ['Read the ', { text: 'full report', link: 'https://example.com/report' }, ' online.'] },
  { image: TINY_PNG, alt: 'Amber square', width: 32, height: 32 },
];

export function sampleDocx(): File {
  return new File([buildDocx(SAMPLE_BLOCKS) as BlobPart], 'quarterly-update.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}
