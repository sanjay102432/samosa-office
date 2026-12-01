import type { WorkDocument } from '../types';
import { newSpreadsheet, newTextDocument, sheetFromMatrix } from '../lib/documents';
import { baseName, extensionOf, MAX_IMPORT_BYTES, parseCSV } from '../lib/files';
import { markdownToHTML, sanitizeHTML, textToHTML } from '../lib/sanitize';

export const DOC_EXT = ['docx', 'html', 'htm', 'md', 'markdown', 'txt', 'pdf', 'rtf', 'json', 'xml', 'log'];
export const SHEET_EXT = ['xlsx', 'csv', 'tsv'];
export const IMPORT_ACCEPT = [...DOC_EXT, ...SHEET_EXT].map(e => `.${e}`).join(',');

function rtfToText(rtf: string): string {
  return rtf.replace(/\\par[d]?/g, '\n').replace(/\{\\\*[^}]*\}/g, '').replace(/\\'([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\[a-z]+-?\d* ?/gi, '').replace(/[{}]/g, '').trim();
}

export async function importToDocument(file: File): Promise<WorkDocument> {
  if (file.size > MAX_IMPORT_BYTES) throw new Error('Files larger than 50 MB cannot be opened for editing.');
  const ext = extensionOf(file.name);
  const name = baseName(file.name);
  if (ext === 'xlsx') {
    const { importXLSX } = await import('../lib/xlsx');
    return newSpreadsheet(name, await importXLSX(file));
  }
  if (ext === 'csv' || ext === 'tsv') {
    const text = await file.text();
    return newSpreadsheet(name, [sheetFromMatrix('Sheet1', parseCSV(text, ext === 'tsv' ? '\t' : undefined), true)]);
  }
  if (ext === 'docx') { const { readDocxAsHTML } = await import('../lib/docx'); return newTextDocument(name, await readDocxAsHTML(file)); }
  if (ext === 'pdf') { const { readPDFAsHTML } = await import('../lib/docx'); return newTextDocument(name, await readPDFAsHTML(file)); }
  const text = await file.text();
  if (ext === 'html' || ext === 'htm') {
    const doc = new DOMParser().parseFromString(text, 'text/html');
    return newTextDocument(name, sanitizeHTML(doc.body.innerHTML));
  }
  if (ext === 'md' || ext === 'markdown') return newTextDocument(name, markdownToHTML(text));
  if (ext === 'rtf') return newTextDocument(name, textToHTML(rtfToText(text)));
  if (ext === 'json') { try { return newTextDocument(name, `<pre>${textToHTML(JSON.stringify(JSON.parse(text), null, 2)).replace(/<\/?p>/g, '\n')}</pre>`); } catch { /* fall through */ } }
  if (DOC_EXT.includes(ext) || file.type.startsWith('text/')) return newTextDocument(name, textToHTML(text));
  throw new Error(`.${ext || 'unknown'} files can't be edited. Try opening it in the Document Viewer.`);
}
