import type { SpreadsheetCell, SpreadsheetSheet, CellStyle } from '../../types';
import { cellKey, shiftFormula } from '../../lib/formula';

export interface Pos { r: number; c: number; }
export interface Sel { anchor: Pos; focus: Pos; }
export interface Rect { r1: number; c1: number; r2: number; c2: number; }

export const rectOf = (s: Sel): Rect => ({ r1: Math.min(s.anchor.r, s.focus.r), c1: Math.min(s.anchor.c, s.focus.c), r2: Math.max(s.anchor.r, s.focus.r), c2: Math.max(s.anchor.c, s.focus.c) });
export const inRect = (rect: Rect, r: number, c: number) => r >= rect.r1 && r <= rect.r2 && c >= rect.c1 && c <= rect.c2;

export function forEachCell(rect: Rect, fn: (r: number, c: number) => void) {
  for (let r = rect.r1; r <= rect.r2; r++) for (let c = rect.c1; c <= rect.c2; c++) fn(r, c);
}

export function rawOf(cell?: SpreadsheetCell): string { return cell?.formula ?? cell?.value ?? ''; }

export function cellFromRaw(raw: string, style?: CellStyle): SpreadsheetCell | null {
  if (!raw && !style) return null;
  const cell: SpreadsheetCell = raw.startsWith('=') && raw.length > 1 ? { value: '', formula: raw } : { value: raw };
  if (style && Object.keys(style).length) cell.style = style;
  return cell;
}

export function setRaw(sheet: SpreadsheetSheet, updates: Map<string, string>): SpreadsheetSheet {
  const data = { ...sheet.data };
  updates.forEach((raw, key) => {
    const cell = cellFromRaw(raw, data[key]?.style);
    if (cell) data[key] = cell; else delete data[key];
  });
  return { ...sheet, data };
}

export function styleRect(sheet: SpreadsheetSheet, rect: Rect, patch: (style: CellStyle) => CellStyle): SpreadsheetSheet {
  const data = { ...sheet.data };
  forEachCell(rect, (r, c) => {
    const key = cellKey(r, c);
    const prev = data[key] ?? { value: '' };
    const style = patch({ ...(prev.style ?? {}) });
    Object.keys(style).forEach(k => { const v = style[k as keyof CellStyle]; if (v === undefined || v === false || v === '') delete style[k as keyof CellStyle]; });
    const next: SpreadsheetCell = { ...prev, style };
    if (!Object.keys(style).length) delete next.style;
    if (!next.value && !next.formula && !next.style) delete data[key]; else data[key] = next;
  });
  return { ...sheet, data };
}

export function usedBounds(sheet: SpreadsheetSheet): { rows: number; cols: number } {
  let rows = 0; let cols = 0;
  for (const [key, cell] of Object.entries(sheet.data)) {
    if (!cell.value && !cell.formula) continue;
    const [r, c] = key.split(':').map(Number);
    rows = Math.max(rows, r + 1); cols = Math.max(cols, c + 1);
  }
  return { rows, cols };
}

function remap(sheet: SpreadsheetSheet, axis: 'row' | 'col', at: number, delta: number): SpreadsheetSheet {
  const data: Record<string, SpreadsheetCell> = {};
  for (const [key, cell] of Object.entries(sheet.data)) {
    let [r, c] = key.split(':').map(Number);
    const idx = axis === 'row' ? r : c;
    if (delta < 0 && idx >= at && idx < at - delta) continue;
    if (idx >= at) { if (axis === 'row') r += delta; else c += delta; }
    data[cellKey(r, c)] = cell.formula ? { ...cell, formula: shiftFormula(cell.formula, axis, at, delta) } : cell;
  }
  const colWidths: Record<number, number> = {};
  if (sheet.colWidths) for (const [k, w] of Object.entries(sheet.colWidths)) {
    const c = Number(k);
    if (axis === 'col' && delta < 0 && c >= at && c < at - delta) continue;
    colWidths[axis === 'col' && c >= at ? c + delta : c] = w;
  }
  return { ...sheet, data, colWidths, rows: axis === 'row' ? Math.max(20, sheet.rows + delta) : sheet.rows, cols: axis === 'col' ? Math.max(5, sheet.cols + delta) : sheet.cols };
}
export const insertRows = (s: SpreadsheetSheet, at: number, n = 1) => remap(s, 'row', at, n);
export const deleteRows = (s: SpreadsheetSheet, at: number, n = 1) => remap(s, 'row', at, -n);
export const insertCols = (s: SpreadsheetSheet, at: number, n = 1) => remap(s, 'col', at, n);
export const deleteCols = (s: SpreadsheetSheet, at: number, n = 1) => remap(s, 'col', at, -n);

export function sortRows(sheet: SpreadsheetSheet, rect: Rect, byCol: number, dir: 1 | -1, display: (r: number, c: number) => unknown): SpreadsheetSheet {
  const rows = Array.from({ length: rect.r2 - rect.r1 + 1 }, (_, i) => rect.r1 + i);
  const keyOf = (r: number) => display(r, byCol);
  rows.sort((a, b) => {
    const x = keyOf(a); const y = keyOf(b);
    if (x === '' && y !== '') return 1;
    if (y === '' && x !== '') return -1;
    if (typeof x === 'number' && typeof y === 'number') return (x - y) * dir;
    return String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: 'base' }) * dir;
  });
  const data = { ...sheet.data };
  const snapshot = new Map<string, SpreadsheetCell | undefined>();
  forEachCell(rect, (r, c) => snapshot.set(cellKey(r, c), sheet.data[cellKey(r, c)]));
  rows.forEach((src, i) => {
    const dest = rect.r1 + i;
    for (let c = rect.c1; c <= rect.c2; c++) {
      const cell = snapshot.get(cellKey(src, c));
      if (cell) data[cellKey(dest, c)] = cell; else delete data[cellKey(dest, c)];
    }
  });
  return { ...sheet, data };
}

export function parseClipboardGrid(text: string): string[][] {
  const rows = text.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n');
  return rows.map(r => r.split('\t'));
}
