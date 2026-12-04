import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'spreadsheet-converter',
  added: '2026-12-02',
  name: 'Spreadsheet converter',
  category: 'text',
  summary: 'Convert between Excel .xlsx and .xls, OpenDocument .ods, CSV, TSV and JSON in any direction, pick the sheet, and convert many files at once.',
  keywords: ['xlsx to csv', 'csv to xlsx', 'excel to json', 'json to excel', 'ods to xlsx', 'xls to xlsx', 'excel converter', 'sheet to csv', 'tsv to csv'],
  accepts: ['.xlsx', '.xls', '.ods', '.csv', '.tsv', '.json', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel', 'application/vnd.oasis.opendocument.spreadsheet', 'text/csv', 'application/json'],
  outputs: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/csv', 'application/json', 'application/vnd.oasis.opendocument.spreadsheet', 'application/vnd.ms-excel', 'text/tab-separated-values'],
  wave: 1,
  steps: [
    'Drop one or more spreadsheets: .xlsx, .xls, .ods, .csv, .tsv or .json.',
    'Choose the format to convert to and which sheet to use, or all sheets.',
    'Download the converted files, as a zip when there are several.',
  ],
  faq: [
    { q: 'What happens to workbooks with several sheets?', a: 'Pick one sheet, or "All sheets". Excel and OpenDocument output keep all chosen sheets in one workbook; CSV, TSV and JSON make one file per sheet, since those formats hold a single table.' },
    { q: 'How is JSON laid out?', a: 'Output is an array of objects, one per row, keyed by the first row\'s headings. JSON input can be an array of objects, an array of arrays, or an object whose values are such arrays (each becomes a sheet).' },
    { q: 'Are formulas and formatting kept?', a: 'Converting between Excel and OpenDocument keeps values, formulas and basic number formats. CSV, TSV and JSON hold only the values you see, so styling, charts and formulas are left out. Conversion uses the SheetJS library on your device.' },
  ],
};
