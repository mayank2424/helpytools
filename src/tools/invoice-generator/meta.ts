import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'invoice-generator',
  added: '2026-12-02',
  name: 'Invoice generator',
  category: 'everyday',
  summary: 'Make a clean PDF invoice for your own work, with line items, tax, discount, any currency and your logo, built on your device.',
  keywords: ['invoice', 'bill', 'billing', 'freelance', 'invoice template', 'pdf invoice', 'gst', 'vat', 'quote', 'estimate'],
  outputs: ['application/pdf'],
  wave: 1,
  steps: [
    'Fill in your details, your client and the work you did. Totals update as you type.',
    'Add your tax rate, any discount, the currency and an optional logo.',
    'Press Create PDF. Your details are remembered in this browser for the next invoice.',
  ],
  faq: [
    { q: 'Is my invoice uploaded anywhere?', a: 'No. The PDF is built in your browser. Your details are saved only in this browser\'s local storage so the next invoice is quicker, and Clear saved details removes them.' },
    { q: 'How is tax worked out?', a: 'Line amounts are added up, the discount is taken off, then tax is charged on what is left. Every amount is rounded to the cent (or the currency\'s smallest unit) the same way each time.' },
    { q: 'Does it handle GST, VAT or sales tax rules?', a: 'It applies one tax rate you choose and labels it with the name you give (GST, VAT, sales tax). It does not know local invoicing law, so check what your country requires, such as a tax number on the invoice.' },
    { q: 'Can I use it for someone else\'s business?', a: 'It is meant for billing your own work or your own business. Do not use it to make receipts or invoices for purchases that did not happen.' },
  ],
};
