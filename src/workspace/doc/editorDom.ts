import { sanitizeHTML } from '../../lib/sanitize';

export function exec(command: string, value?: string) {
  document.execCommand(command, false, value);
}

export function saveSelection(root: HTMLElement): Range | null {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return null;
  const range = sel.getRangeAt(0);
  return root.contains(range.commonAncestorContainer) ? range.cloneRange() : null;
}

export function restoreSelection(root: HTMLElement, range: Range | null) {
  root.focus({ preventScroll: true });
  if (!range) return;
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);
}

export function insertHTML(html: string) {
  exec('insertHTML', sanitizeHTML(html));
}

const SIZE_PT: Record<string, number> = { '8': 8, '9': 9, '10': 10, '11': 11, '12': 12, '14': 14, '16': 16, '18': 18, '20': 20, '24': 24, '28': 28, '32': 32, '36': 36, '48': 48, '72': 72 };
export const FONT_SIZES = Object.keys(SIZE_PT);

/** execCommand only supports sizes 1-7; apply 7 then rewrite to an explicit point size. */
export function applyFontSize(root: HTMLElement, pt: string) {
  exec('styleWithCSS', 'false');
  exec('fontSize', '7');
  root.querySelectorAll('font[size="7"]').forEach(font => {
    const span = document.createElement('span');
    span.style.fontSize = `${SIZE_PT[pt] ?? Number(pt)}pt`;
    while (font.firstChild) span.appendChild(font.firstChild);
    font.replaceWith(span);
  });
}

export function applyColor(kind: 'foreColor' | 'hiliteColor', color: string) {
  exec('styleWithCSS', 'true');
  exec(kind, color);
  exec('styleWithCSS', 'false');
}

export function closest<T extends HTMLElement>(root: HTMLElement, selector: string): T | null {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return null;
  let node: Node | null = sel.getRangeAt(0).startContainer;
  if (node.nodeType === Node.TEXT_NODE) node = node.parentNode;
  const el = (node as Element | null)?.closest?.(selector) as T | null;
  return el && root.contains(el) ? el : null;
}

export function tableHTML(rows: number, cols: number, header = true): string {
  const cell = (tag: string, r: number, c: number) => `<${tag}>${tag === 'th' ? `Header ${c + 1}` : '<br>'}</${tag}>`;
  const body = Array.from({ length: rows }, (_, r) => `<tr>${Array.from({ length: cols }, (_, c) => cell(header && r === 0 ? 'th' : 'td', r, c)).join('')}</tr>`).join('');
  return `<table><tbody>${body}</tbody></table><p><br></p>`;
}

export function tableAction(root: HTMLElement, action: 'row-above' | 'row-below' | 'col-left' | 'col-right' | 'del-row' | 'del-col' | 'del-table') {
  const cell = closest<HTMLTableCellElement>(root, 'td,th');
  const table = cell?.closest('table');
  if (!cell || !table) return false;
  const row = cell.parentElement as HTMLTableRowElement;
  const index = cell.cellIndex;
  const rows = Array.from(table.rows);
  if (action === 'row-above' || action === 'row-below') {
    const clone = document.createElement('tr');
    Array.from(row.cells).forEach(() => { const td = document.createElement('td'); td.innerHTML = '<br>'; clone.appendChild(td); });
    row.parentElement!.insertBefore(clone, action === 'row-above' ? row : row.nextSibling);
  } else if (action === 'col-left' || action === 'col-right') {
    rows.forEach(r => { const ref = r.cells[index]; const td = document.createElement(ref?.tagName.toLowerCase() === 'th' ? 'th' : 'td'); td.innerHTML = '<br>'; r.insertBefore(td, action === 'col-left' ? ref : ref?.nextSibling ?? null); });
  } else if (action === 'del-row') {
    if (rows.length <= 1) table.remove(); else row.remove();
  } else if (action === 'del-col') {
    if (row.cells.length <= 1) table.remove(); else rows.forEach(r => r.cells[index]?.remove());
  } else table.remove();
  return true;
}

export async function imageFileToDataURL(file: File, maxSide = 1600): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return canvas.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.88);
}

export function buildTOC(root: HTMLElement): string {
  const headings = Array.from(root.querySelectorAll<HTMLElement>('h1,h2,h3')).filter(h => !h.closest('.toc'));
  if (!headings.length) return '';
  const items = headings.map((h, i) => {
    if (!h.id) h.id = `h-${i}-${Math.random().toString(36).slice(2, 6)}`;
    const level = Number(h.tagName[1]);
    return `<li style="margin-left: ${(level - 1) * 18}px"><a href="#${h.id}">${(h.textContent ?? '').replace(/[<>&]/g, '')}</a></li>`;
  }).join('');
  return `<nav class="toc"><p><strong>Table of contents</strong></p><ul>${items}</ul></nav><p><br></p>`;
}

export function changeCase(mode: 'upper' | 'lower' | 'title' | 'sentence') {
  const sel = window.getSelection();
  const text = sel?.toString();
  if (!text) return false;
  const out = mode === 'upper' ? text.toUpperCase() : mode === 'lower' ? text.toLowerCase()
    : mode === 'title' ? text.toLowerCase().replace(/(^|[\s\-(“"])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())
    : text.toLowerCase().replace(/(^\s*\p{L}|[.!?]\s+\p{L})/gu, m => m.toUpperCase());
  exec('insertText', out);
  return true;
}

/** Collect text-node ranges that match a query. */
export function findRanges(root: HTMLElement, query: string, matchCase: boolean, wholeWord: boolean): Range[] {
  if (!query) return [];
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(wholeWord ? `\\b${escaped}\\b` : escaped, matchCase ? 'g' : 'gi');
  const ranges: Range[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const text = node.data;
    pattern.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = pattern.exec(text))) {
      if (!m[0]) { pattern.lastIndex++; continue; }
      const r = document.createRange();
      r.setStart(node, m.index);
      r.setEnd(node, m.index + m[0].length);
      ranges.push(r);
      if (ranges.length > 5000) return ranges;
    }
  }
  return ranges;
}

type HighlightRegistry = { set(name: string, h: unknown): void; delete(name: string): void };
export function highlightRanges(name: string, ranges: Range[]) {
  const css = (globalThis as unknown as { CSS?: { highlights?: HighlightRegistry } }).CSS;
  const HighlightCtor = (globalThis as unknown as { Highlight?: new (...r: Range[]) => unknown }).Highlight;
  if (!css?.highlights || !HighlightCtor) return;
  if (!ranges.length) css.highlights.delete(name);
  else css.highlights.set(name, new HighlightCtor(...ranges));
}

export const SYMBOLS = ['©', '®', '™', '€', '£', '¥', '₹', '§', '¶', '†', '•', '–', '—', '…', '±', '×', '÷', '≈', '≠', '≤', '≥', '∞', '°', 'µ', 'π', 'Ω', '∑', '√', '←', '→', '↑', '↓', '✓', '✗', '★', '☆', '♥', '½', '¼', '¾'];
