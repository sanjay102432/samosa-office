import JSZip from 'jszip';
import type { SpreadsheetCell, SpreadsheetSheet } from '../types';
import { cellKey, colName, colIndex, createCalculator, isError } from './formula';
import { uid } from './files';

const xmlEscape = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]!)).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

export async function exportXLSX(sheets: SpreadsheetSheet[]): Promise<Blob> {
  const zip = new JSZip();
  const calc = createCalculator(sheets);
  // Style 0 = default, 1 = bold.
  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  zip.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${xmlEscape(s.name.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
  zip.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  zip.file('xl/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf fontId="0"/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>`);
  sheets.forEach((sheet, i) => {
    const rows = new Map<number, string[]>();
    Object.entries(sheet.data).forEach(([key, cell]) => {
      const [r, c] = key.split(':').map(Number);
      if (!cell.value && !cell.formula) return;
      const ref = `${colName(c)}${r + 1}`;
      const s = cell.style?.b ? ' s="1"' : '';
      let xml: string;
      if (cell.formula) {
        const v = calc.value(sheet, r, c);
        const f = `<f>${xmlEscape(cell.formula.replace(/^=/, ''))}</f>`;
        xml = typeof v === 'number' ? `<c r="${ref}"${s}>${f}<v>${v}</v></c>` : typeof v === 'boolean' ? `<c r="${ref}"${s} t="b">${f}<v>${v ? 1 : 0}</v></c>` : isError(v) ? `<c r="${ref}"${s} t="e">${f}<v>${v.code}</v></c>` : `<c r="${ref}"${s} t="str">${f}<v>${xmlEscape(v)}</v></c>`;
      } else if (/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(cell.value.trim())) xml = `<c r="${ref}"${s}><v>${Number(cell.value)}</v></c>`;
      else xml = `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${xmlEscape(cell.value)}</t></is></c>`;
      const list = rows.get(r) ?? [];
      list[c] = xml;
      rows.set(r, list);
    });
    const cols = sheet.colWidths && Object.keys(sheet.colWidths).length ? `<cols>${Object.entries(sheet.colWidths).map(([c, w]) => `<col min="${Number(c) + 1}" max="${Number(c) + 1}" width="${Math.round(w / 7)}" customWidth="1"/>`).join('')}</cols>` : '';
    const body = [...rows.entries()].sort((a, b) => a[0] - b[0]).map(([r, cells]) => `<row r="${r + 1}">${cells.filter(Boolean).join('')}</row>`).join('');
    zip.file(`xl/worksheets/sheet${i + 1}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${cols}<sheetData>${body}</sheetData></worksheet>`);
  });
  return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', compression: 'DEFLATE' });
}

const parseXML = (text: string) => {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('The spreadsheet contains malformed XML.');
  return doc;
};
const byTag = (root: Document | Element, tag: string) => Array.from(root.getElementsByTagNameNS('*', tag));

export async function importXLSX(file: Blob): Promise<SpreadsheetSheet[]> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const workbookEntry = zip.file('xl/workbook.xml');
  if (!workbookEntry) throw new Error('This file is not a valid XLSX workbook.');
  const workbook = parseXML(await workbookEntry.async('text'));
  const rels = zip.file('xl/_rels/workbook.xml.rels') ? parseXML(await zip.file('xl/_rels/workbook.xml.rels')!.async('text')) : null;
  const target = new Map<string, string>();
  if (rels) byTag(rels, 'Relationship').forEach(r => target.set(r.getAttribute('Id') ?? '', r.getAttribute('Target') ?? ''));
  const shared: string[] = [];
  const sst = zip.file('xl/sharedStrings.xml');
  if (sst) byTag(parseXML(await sst.async('text')), 'si').forEach(si => shared.push(byTag(si, 't').map(t => t.textContent ?? '').join('')));
  const sheets: SpreadsheetSheet[] = [];
  const entries = byTag(workbook, 'sheet');
  for (let i = 0; i < entries.length && i < 50; i++) {
    const el = entries[i];
    const rid = el.getAttribute('r:id') ?? el.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') ?? '';
    let path = target.get(rid) ?? `worksheets/sheet${i + 1}.xml`;
    path = path.startsWith('/') ? path.slice(1) : `xl/${path.replace(/^\.\//, '')}`;
    const entry = zip.file(path);
    if (!entry) continue;
    const xml = parseXML(await entry.async('text'));
    const data: Record<string, SpreadsheetCell> = {};
    let maxRow = 0; let maxCol = 0;
    byTag(xml, 'c').forEach(c => {
      const ref = (c.getAttribute('r') ?? '').match(/^([A-Z]+)(\d+)$/);
      if (!ref) return;
      const row = Number(ref[2]) - 1; const col = colIndex(ref[1]);
      if (row > 5000 || col > 200) return;
      const type = c.getAttribute('t');
      const f = byTag(c, 'f')[0]?.textContent;
      const v = byTag(c, 'v')[0]?.textContent ?? '';
      let value = v;
      if (type === 's') value = shared[Number(v)] ?? '';
      else if (type === 'inlineStr') value = byTag(c, 't').map(t => t.textContent ?? '').join('');
      else if (type === 'b') value = v === '1' ? 'TRUE' : 'FALSE';
      if (!value && !f) return;
      data[cellKey(row, col)] = f ? { value: '', formula: `=${f}` } : { value };
      maxRow = Math.max(maxRow, row); maxCol = Math.max(maxCol, col);
    });
    sheets.push({ id: uid(), name: el.getAttribute('name') ?? `Sheet ${i + 1}`, rows: Math.max(100, maxRow + 20), cols: Math.max(26, maxCol + 5), data });
  }
  if (!sheets.length) throw new Error('No worksheets were found in this workbook.');
  return sheets;
}
