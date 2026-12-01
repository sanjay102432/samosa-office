import type { AnyDocument, PageSetup, SpreadsheetCell, SpreadsheetDocument, SpreadsheetSheet, TextDocument, WorkDocument } from '../types';
import { cellKey } from './formula';
import { escapeHTML } from './sanitize';
import { uid } from './files';

export const DEFAULT_PAGE: PageSetup = { size: 'a4', orientation: 'portrait', margin: 'normal', columns: 1, lineHeight: 1.6, customWidthMm: 210, customHeightMm: 297, border: 'none' };

export function emptySheet(name = 'Sheet1', rows = 100, cols = 26): SpreadsheetSheet {
  return { id: uid(), name, rows, cols, data: {}, freezeRow: true };
}

export function sheetFromMatrix(name: string, matrix: string[][], boldHeader = true): SpreadsheetSheet {
  const data: Record<string, SpreadsheetCell> = {};
  matrix.forEach((row, r) => row.forEach((value, c) => {
    if (value === '') return;
    data[cellKey(r, c)] = value.startsWith('=') ? { value: '', formula: value } : { value };
    if (boldHeader && r === 0) data[cellKey(r, c)].style = { b: true, bg: 'var(--sheet-head)' };
  }));
  return { id: uid(), name, rows: Math.max(100, matrix.length + 30), cols: Math.max(26, Math.max(0, ...matrix.map(r => r.length)) + 4), data, freezeRow: true };
}

export function sheetToMatrix(sheet: SpreadsheetSheet, useFormulas = false): string[][] {
  let maxRow = -1; let maxCol = -1;
  Object.keys(sheet.data).forEach(k => { const [r, c] = k.split(':').map(Number); const cell = sheet.data[k]; if (cell.value || cell.formula) { maxRow = Math.max(maxRow, r); maxCol = Math.max(maxCol, c); } });
  return Array.from({ length: maxRow + 1 }, (_, r) => Array.from({ length: maxCol + 1 }, (_, c) => { const cell = sheet.data[cellKey(r, c)]; return (useFormulas ? cell?.formula : undefined) ?? cell?.value ?? ''; }));
}

export function newTextDocument(name = 'Untitled document', content = '<p><br></p>', page: Partial<PageSetup> = {}): TextDocument {
  const now = Date.now();
  return { id: uid(), type: 'document', name, content, page: { ...DEFAULT_PAGE, ...page }, createdAt: now, updatedAt: now };
}

export function newSpreadsheet(name = 'Untitled spreadsheet', sheets: SpreadsheetSheet[] = [emptySheet()]): SpreadsheetDocument {
  const now = Date.now();
  return { id: uid(), type: 'spreadsheet', name, sheets, activeSheetId: sheets[0].id, createdAt: now, updatedAt: now };
}

/** Upgrade documents saved by earlier versions (csv/presentation) into editable shapes. */
export function normalizeDocument(doc: AnyDocument): WorkDocument {
  if (doc.type === 'document') return { ...doc, page: { ...DEFAULT_PAGE, ...(doc.page ?? {}) } };
  if (doc.type === 'spreadsheet') return { ...doc, sheets: doc.sheets.length ? doc.sheets.map(s => ({ ...s, rows: Math.max(s.rows, 50), cols: Math.max(s.cols, 12) })) : [emptySheet()] };
  if (doc.type === 'csv') {
    const sheet = sheetFromMatrix('Sheet1', [doc.headers, ...doc.rows]);
    return { id: doc.id, type: 'spreadsheet', name: doc.name, sheets: [sheet], activeSheetId: sheet.id, createdAt: doc.createdAt, updatedAt: doc.updatedAt };
  }
  const content = doc.slides.map(s => s.elements.map((e, i) => (i === 0 ? `<h2>${escapeHTML(e.content ?? '')}</h2>` : `<p>${escapeHTML(e.content ?? '').replace(/\n/g, '<br>')}</p>`)).join('')).join('<hr class="page-break">');
  return { id: doc.id, type: 'document', name: doc.name, content, page: DEFAULT_PAGE, createdAt: doc.createdAt, updatedAt: doc.updatedAt };
}

export interface Template { id: string; name: string; description: string; kind: 'document' | 'spreadsheet'; create: () => WorkDocument; }

const today = () => new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });

export const TEMPLATES: Template[] = [
  { id: 'blank-doc', name: 'Blank document', description: 'A clean page', kind: 'document', create: () => newTextDocument() },
  {
    id: 'report', name: 'Project report', description: 'Headings, summary and table', kind: 'document',
    create: () => newTextDocument('Project report', `<h1>Quarterly Project Report</h1><p><em>Prepared ${today()}</em></p><h2>Executive summary</h2><p>Summarize the goal, the progress made this quarter, and the decisions you need from readers. Keep it short and specific.</p><h2>Highlights</h2><ul><li>Shipped the new onboarding flow ahead of schedule.</li><li>Reduced support response time by 32%.</li><li>Launched two partner integrations.</li></ul><h2>Metrics</h2><table><tbody><tr><th>Metric</th><th>Target</th><th>Actual</th></tr><tr><td>Active users</td><td>12,000</td><td>13,450</td></tr><tr><td>Retention</td><td>40%</td><td>44%</td></tr><tr><td>NPS</td><td>45</td><td>51</td></tr></tbody></table><h2>Next steps</h2><ol><li>Finalize the roadmap for next quarter.</li><li>Hire two additional engineers.</li></ol>`),
  },
  {
    id: 'letter', name: 'Formal letter', description: 'Business letter layout', kind: 'document',
    create: () => newTextDocument('Formal letter', `<p style="text-align: right">Your Name<br>Street Address<br>City, Postal Code<br>${today()}</p><p>Recipient Name<br>Company<br>Address</p><p>Dear Recipient,</p><p>I am writing to … State the purpose of the letter in the first paragraph.</p><p>Provide supporting details in the second paragraph, keeping the tone professional and concise.</p><p>Thank you for your time and consideration.</p><p>Sincerely,<br><br>Your Name</p>`),
  },
  {
    id: 'resume', name: 'Résumé', description: 'One-page professional CV', kind: 'document',
    create: () => newTextDocument('Résumé', `<h1 style="text-align: center">Your Name</h1><p style="text-align: center">email@example.com · +00 000 000 · City, Country</p><hr><h2>Profile</h2><p>Results-driven professional with experience in … Two or three lines describing your strengths.</p><h2>Experience</h2><h3>Job Title — Company</h3><p><em>2022 – Present</em></p><ul><li>Achievement with a measurable outcome.</li><li>Another achievement that shows impact.</li></ul><h2>Education</h2><p><strong>Degree</strong>, University — 2021</p><h2>Skills</h2><p>Skill one · Skill two · Skill three · Skill four</p>`),
  },
  {
    id: 'notes', name: 'Meeting notes', description: 'Agenda, decisions, actions', kind: 'document',
    create: () => newTextDocument('Meeting notes', `<h1>Meeting notes</h1><p><strong>Date:</strong> ${today()}<br><strong>Attendees:</strong> </p><h2>Agenda</h2><ol><li>Topic one</li><li>Topic two</li></ol><h2>Decisions</h2><ul><li></li></ul><h2>Action items</h2><table><tbody><tr><th>Task</th><th>Owner</th><th>Due</th></tr><tr><td></td><td></td><td></td></tr></tbody></table>`),
  },
  { id: 'blank-sheet', name: 'Blank spreadsheet', description: 'Empty grid', kind: 'spreadsheet', create: () => newSpreadsheet() },
  {
    id: 'budget', name: 'Monthly budget', description: 'Income, expenses, totals', kind: 'spreadsheet',
    create: () => {
      const s = sheetFromMatrix('Budget', [['Category', 'Planned', 'Actual', 'Difference'], ['Rent', '1200', '1200', '=B2-C2'], ['Groceries', '400', '365', '=B3-C3'], ['Transport', '150', '172', '=B4-C4'], ['Utilities', '180', '164', '=B5-C5'], ['Entertainment', '120', '98', '=B6-C6'], ['Savings', '500', '500', '=B7-C7'], ['Total', '=SUM(B2:B7)', '=SUM(C2:C7)', '=SUM(D2:D7)']]);
      ['B', 'C', 'D'].forEach((_, i) => { for (let r = 1; r <= 7; r++) { const cell = s.data[cellKey(r, i + 1)]; if (cell) cell.style = { ...cell.style, fmt: 'currency' }; } });
      for (let c = 0; c < 4; c++) s.data[cellKey(7, c)].style = { ...s.data[cellKey(7, c)].style, b: true };
      s.colWidths = { 0: 150 };
      return newSpreadsheet('Monthly budget', [s]);
    },
  },
  {
    id: 'invoice', name: 'Invoice', description: 'Line items with tax', kind: 'spreadsheet',
    create: () => {
      const s = sheetFromMatrix('Invoice', [['Item', 'Qty', 'Unit price', 'Amount'], ['Design work', '10', '85', '=B2*C2'], ['Development', '24', '95', '=B3*C3'], ['Hosting (annual)', '1', '240', '=B4*C4'], ['', '', 'Subtotal', '=SUM(D2:D4)'], ['', '', 'Tax rate', '0.18'], ['', '', 'Tax', '=D5*D6'], ['', '', 'Total', '=D5+D7']]);
      for (let r = 1; r <= 7; r++) { const cell = s.data[cellKey(r, 3)]; if (cell) cell.style = { fmt: r === 5 ? 'percent' : 'currency' }; }
      s.data[cellKey(7, 2)].style = { b: true }; s.data[cellKey(7, 3)].style = { b: true, fmt: 'currency' };
      s.colWidths = { 0: 170 };
      return newSpreadsheet('Invoice', [s]);
    },
  },
  {
    id: 'tracker', name: 'Task tracker', description: 'Status, owner, progress', kind: 'spreadsheet',
    create: () => {
      const s = sheetFromMatrix('Tasks', [['Task', 'Owner', 'Status', 'Progress', 'Due'], ['Research', 'Asha', 'Done', '1', '2025-01-10'], ['Wireframes', 'Ravi', 'In progress', '0.6', '2025-01-24'], ['Build MVP', 'Sanjay', 'In progress', '0.35', '2025-02-14'], ['User testing', 'Meera', 'Not started', '0', '2025-03-01'], ['Overall', '', '=COUNTIF(C2:C5,"Done")&" of "&COUNTA(A2:A5)&" done"', '=AVERAGE(D2:D5)', '']]);
      for (let r = 1; r <= 5; r++) { const cell = s.data[cellKey(r, 3)]; if (cell) cell.style = { ...cell.style, fmt: 'percent' }; }
      s.colWidths = { 0: 150, 2: 180 };
      return newSpreadsheet('Task tracker', [s]);
    },
  },
];
