import { expose } from '../../kit/worker-side';
import { loadPdf, savePdf, outBuffer, pdfLib } from '../merge-pdf/shared/load';
import type { FieldInfo } from './logic';

type Input = { op: 'read'; bytes: ArrayBuffer; name: string } | { op: 'fill'; bytes: ArrayBuffer; name: string; values: Record<string, FieldInfo['value']>; flatten: boolean };

expose<Input, unknown>(async (input, progress) => {
  const L = await pdfLib();
  const doc = await loadPdf(input.bytes, input.name);
  const form = doc.getForm();
  const fields = form.getFields();
  if (input.op === 'read') {
    const out: FieldInfo[] = [];
    for (const f of fields) {
      const name = f.getName();
      const readOnly = f.isReadOnly();
      if (f instanceof L.PDFTextField) out.push({ name, kind: 'text', value: f.getText() || '', multiline: f.isMultiline(), readOnly, maxLength: f.getMaxLength() });
      else if (f instanceof L.PDFCheckBox) out.push({ name, kind: 'checkbox', value: f.isChecked(), readOnly });
      else if (f instanceof L.PDFRadioGroup) out.push({ name, kind: 'radio', value: f.getSelected() || '', options: f.getOptions(), readOnly });
      else if (f instanceof L.PDFDropdown) out.push({ name, kind: 'dropdown', value: f.getSelected()[0] || '', options: f.getOptions(), readOnly });
      else if (f instanceof L.PDFOptionList) out.push({ name, kind: 'list', value: f.getSelected(), options: f.getOptions(), readOnly, multiple: f.isMultiselect() });
    }
    const xfa = !!form.acroForm.dict.get(L.PDFName.of('XFA'));
    return { fields: out, xfa };
  }
  const font = await doc.embedFont(L.StandardFonts.Helvetica);
  let i = 0;
  const entries = Object.entries(input.values);
  for (const [name, v] of entries) {
    const f = form.getFieldMaybe(name);
    if (!f) continue;
    try {
      if (f instanceof L.PDFTextField) {
        const s = String(v ?? '');
        for (const ch of s.replace(/[\r\n]/g, '')) { try { font.encodeText(ch); } catch { throw new Error(`The field "${name}" contains "${ch}", which the form font cannot show. Remove that character and try again.`); } }
        const max = f.getMaxLength();
        f.setText(max !== undefined ? s.slice(0, max) : s);
      } else if (f instanceof L.PDFCheckBox) { if (v) f.check(); else f.uncheck(); }
      else if (f instanceof L.PDFRadioGroup) { if (v) f.select(String(v)); else f.clear(); }
      else if (f instanceof L.PDFDropdown) { if (v) f.select(String(v)); else f.clear(); }
      else if (f instanceof L.PDFOptionList) { const arr = (v as string[]) || []; if (arr.length) f.select(arr); else f.clear(); }
    } catch (e) {
      if (e instanceof Error && e.message.startsWith('The field')) throw e;
      throw new Error(`The field "${name}" could not be filled.`);
    }
    progress(++i / entries.length * 0.6, 'Filling fields');
  }
  form.updateFieldAppearances(font);
  if (input.flatten) form.flatten();
  return outBuffer(await savePdf(doc));
}, (o) => (o instanceof ArrayBuffer ? [o] : []));
