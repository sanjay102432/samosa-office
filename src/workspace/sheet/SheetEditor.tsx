import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Undo2, Redo2, Printer, Bold, Italic, Strikethrough, Underline, Baseline, PaintBucket, AlignLeft, AlignCenter, AlignRight, WrapText, DollarSign, Percent,
  Sigma, Filter, ArrowDownAZ, ArrowUpZA, BarChart3, Snowflake, Sparkles, Download, Plus, Search, X, FileSpreadsheet, Loader2, CheckCircle2, Eraser, ShieldCheck, ChevronDown,
} from 'lucide-react';
import type { CellStyle, SpreadsheetDocument, SpreadsheetSheet } from '../../types';
import { useCommands, useStore } from '../../app/store';
import { navigate } from '../../app/router';
import { cellKey, cellLabel, colName, createCalculator, formatValue, FUNCTION_NAMES, isError, parseCellLabel, type Scalar } from '../../lib/formula';
import { downloadFile, pickFile, toCSV, uid } from '../../lib/files';
import { emptySheet, newSpreadsheet, sheetToMatrix } from '../../lib/documents';
import { profileColumns } from '../../lib/lens';
import { escapeHTML } from '../../lib/sanitize';
import { MenuBar, Modal, Popover, ToolButton, type MenuDef } from '../../components/ui';
import { deleteCols, deleteRows, forEachCell, inRect, insertCols, insertRows, parseClipboardGrid, rawOf, rectOf, setRaw, sortRows, styleRect, usedBounds, type Pos, type Rect, type Sel } from './sheetOps';
import Chart, { type ChartData, type ChartType } from './Chart';
import { importToDocument } from '../importers';

const ROW_H = 25;
const HEAD_H = 26;
const ROWHEAD_W = 48;
const DEF_W = 104;
const COLORS = ['#1f1b16', '#5f5a53', '#c0392b', '#e8731a', '#b08900', '#1e8e5a', '#1c7ed6', '#5b5bd6', '#a13fb5', '#ffffff'];
const FILLS = ['', '#fde2e1', '#ffe8cc', '#fff3bf', '#d3f9d8', '#d0ebff', '#e5dbff', '#f1f3f5', '#ffc9c9', '#b2f2bb'];
const POPULAR = ['SUM', 'AVERAGE', 'COUNT', 'MAX', 'MIN', 'IF', 'SUMIF', 'COUNTIF', 'VLOOKUP', 'XLOOKUP', 'ROUND', 'CONCAT', 'TODAY'];

interface Editing { r: number; c: number; value: string; source: 'cell' | 'bar'; }

export default function SheetEditor({ doc }: { doc: SpreadsheetDocument }) {
  const { saveDoc, toast, settings, setPaletteOpen } = useStore();
  const [name, setName] = useState(doc.name);
  const [sheets, setSheets] = useState<SpreadsheetSheet[]>(doc.sheets);
  const [activeId, setActiveId] = useState(doc.sheets.some(s => s.id === doc.activeSheetId) ? doc.activeSheetId : doc.sheets[0].id);
  const [sel, setSel] = useState<Sel>({ anchor: { r: 0, c: 0 }, focus: { r: 0, c: 0 } });
  const [editing, setEditing] = useState<Editing | null>(null);
  const [status, setStatus] = useState<'saved' | 'unsaved' | 'saving'>('saved');
  const [savedAt, setSavedAt] = useState(doc.updatedAt);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewH, setViewH] = useState(600);
  const [filters, setFilters] = useState<Record<number, string> | null>(null);
  const [lens, setLens] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [findQ, setFindQ] = useState('');
  const [chart, setChart] = useState<{ type: ChartType; data: ChartData; title: string } | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [modal, setModal] = useState<null | 'keys' | 'functions'>(null);
  const [fnQuery, setFnQuery] = useState('');
  const past = useRef<SpreadsheetSheet[][]>([]);
  const future = useRef<SpreadsheetSheet[][]>([]);
  const gridRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const clip = useRef<{ text: string; raw: string[][] } | null>(null);
  const saveTimer = useRef<number>();
  const dirty = useRef(false);
  const chartRef = useRef<SVGSVGElement>(null);

  const sheet = sheets.find(s => s.id === activeId) ?? sheets[0];
  const calc = useMemo(() => createCalculator(sheets), [sheets]);
  const rect = rectOf(sel);
  const active = sel.focus;
  const colW = useCallback((c: number) => sheet.colWidths?.[c] ?? DEF_W, [sheet.colWidths]);
  const display = useCallback((r: number, c: number) => { const v = calc.value(sheet, r, c); return formatValue(v, sheet.data[cellKey(r, c)]?.style, settings.currency); }, [calc, sheet, settings.currency]);
  const used = useMemo(() => usedBounds(sheet), [sheet]);

  /* ---------------------------- persistence ---------------------------- */
  const latest = useRef({ name, sheets, activeId });
  latest.current = { name, sheets, activeId };
  const persist = useCallback(async () => {
    window.clearTimeout(saveTimer.current);
    setStatus('saving');
    const now = Date.now();
    const next: SpreadsheetDocument = { ...doc, name: latest.current.name.trim() || 'Untitled spreadsheet', sheets: latest.current.sheets, activeSheetId: latest.current.activeId, updatedAt: now };
    const ok = await saveDoc(next);
    if (ok) { dirty.current = false; setStatus('saved'); setSavedAt(now); } else setStatus('unsaved');
    return ok;
  }, [doc, saveDoc]);
  const markDirty = useCallback(() => {
    dirty.current = true; setStatus('unsaved');
    if (settings.autosave) { window.clearTimeout(saveTimer.current); saveTimer.current = window.setTimeout(() => void persist(), settings.autosaveDelay); }
  }, [persist, settings.autosave, settings.autosaveDelay]);
  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => { if (dirty.current) { void persist(); e.preventDefault(); } };
    window.addEventListener('beforeunload', onUnload);
    return () => { window.removeEventListener('beforeunload', onUnload); if (dirty.current) void persist(); };
  }, [persist]);
  const firstRender = useRef(true);
  useEffect(() => { if (firstRender.current) { firstRender.current = false; return; } markDirty(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [name, activeId]);

  /** Apply a change to the active sheet with undo history. */
  const update = useCallback((fn: (s: SpreadsheetSheet) => SpreadsheetSheet) => {
    setSheets(all => {
      past.current = [...past.current.slice(-80), all];
      future.current = [];
      return all.map(s => (s.id === activeId ? fn(s) : s));
    });
    markDirty();
  }, [activeId, markDirty]);
  const updateAll = useCallback((fn: (all: SpreadsheetSheet[]) => SpreadsheetSheet[]) => {
    setSheets(all => { past.current = [...past.current.slice(-80), all]; future.current = []; return fn(all); });
    markDirty();
  }, [markDirty]);
  const undo = () => { const prev = past.current.pop(); if (!prev) return; setSheets(cur => { future.current.push(cur); return prev; }); if (!prev.some(s => s.id === activeId)) setActiveId(prev[0].id); markDirty(); };
  const redo = () => { const next = future.current.pop(); if (!next) return; setSheets(cur => { past.current.push(cur); return next; }); markDirty(); };

  /* ------------------------------- rows -------------------------------- */
  const rowList = useMemo(() => {
    const all = Array.from({ length: sheet.rows }, (_, i) => i).filter(r => !(sheet.freezeRow && r === 0));
    if (!filters || !Object.values(filters).some(Boolean)) return all;
    return all.filter(r => r >= used.rows || Object.entries(filters).every(([c, q]) => !q || display(r, Number(c)).toLowerCase().includes(q.toLowerCase())));
  }, [sheet.rows, sheet.freezeRow, filters, used.rows, display]);
  const frozenH = sheet.freezeRow ? ROW_H : 0;
  const start = Math.max(0, Math.floor(scrollTop / ROW_H) - 6);
  const end = Math.min(rowList.length, start + Math.ceil(viewH / ROW_H) + 14);

  useEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setViewH(el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Keep the focused cell visible.
  useEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const idx = rowList.indexOf(active.r);
    if (idx >= 0) {
      const top = idx * ROW_H;
      const visibleTop = el.scrollTop;
      const visibleBottom = el.scrollTop + el.clientHeight - HEAD_H - frozenH - (filters ? 30 : 0) - 14;
      if (top < visibleTop) el.scrollTop = top;
      else if (top + ROW_H > visibleBottom) el.scrollTop = top + ROW_H - (el.clientHeight - HEAD_H - frozenH - (filters ? 30 : 0) - 14);
    }
    let left = ROWHEAD_W; for (let c = 0; c < active.c; c++) left += colW(c);
    const frozenW = sheet.freezeCol ? colW(0) : 0;
    if (active.c > 0 || !sheet.freezeCol) {
      if (left - ROWHEAD_W - frozenW < el.scrollLeft) el.scrollLeft = left - ROWHEAD_W - frozenW;
      else if (left + colW(active.c) > el.scrollLeft + el.clientWidth - 14) el.scrollLeft = left + colW(active.c) - el.clientWidth + 14;
    }
  }, [active.r, active.c]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ------------------------------ editing ------------------------------ */
  const move = (dr: number, dc: number, extend = false) => {
    setSel(s => {
      const idx = rowList.indexOf(s.focus.r);
      let r = s.focus.r;
      if (dr) {
        if (sheet.freezeRow && s.focus.r === 0 && dr > 0) r = rowList[0] ?? 1;
        else if (idx >= 0) { const ni = idx + dr; r = ni < 0 ? (sheet.freezeRow ? 0 : rowList[0]) : rowList[Math.min(rowList.length - 1, ni)]; }
        else r = Math.max(0, Math.min(sheet.rows - 1, r + dr));
      }
      const c = Math.max(0, Math.min(sheet.cols - 1, s.focus.c + dc));
      const focus = { r, c };
      return extend ? { anchor: s.anchor, focus } : { anchor: focus, focus };
    });
  };
  const startEdit = (value?: string, source: 'cell' | 'bar' = 'cell') => {
    setEditing({ r: active.r, c: active.c, value: value ?? rawOf(sheet.data[cellKey(active.r, active.c)]), source });
  };
  const commitEdit = (dir?: 'down' | 'right' | 'up' | 'left') => {
    if (!editing) return;
    const { r, c, value } = editing;
    setEditing(null);
    if (value !== rawOf(sheet.data[cellKey(r, c)])) update(s => setRaw(s, new Map([[cellKey(r, c), value]])));
    gridRef.current?.focus({ preventScroll: true });
    if (dir === 'down') move(1, 0); else if (dir === 'right') move(0, 1); else if (dir === 'up') move(-1, 0); else if (dir === 'left') move(0, -1);
  };
  const cancelEdit = () => { setEditing(null); gridRef.current?.focus({ preventScroll: true }); };

  const clearRange = () => update(s => { const m = new Map<string, string>(); forEachCell(rect, (r, c) => m.set(cellKey(r, c), '')); return setRaw(s, m); });
  const style = (patch: (st: CellStyle) => CellStyle) => update(s => styleRect(s, rect, patch));
  const toggle = (k: 'b' | 'i' | 'u' | 's') => { const on = !sheet.data[cellKey(active.r, active.c)]?.style?.[k]; style(st => ({ ...st, [k]: on })); };
  const activeStyle = sheet.data[cellKey(active.r, active.c)]?.style ?? {};

  function rangeMatrix(r: Rect, raw: boolean) {
    const out: string[][] = [];
    for (let i = r.r1; i <= r.r2; i++) { const row: string[] = []; for (let j = r.c1; j <= r.c2; j++) row.push(raw ? rawOf(sheet.data[cellKey(i, j)]) : display(i, j)); out.push(row); }
    return out;
  }
  const onCopy = (e: React.ClipboardEvent, cut = false) => {
    if (editing) return;
    e.preventDefault();
    const text = rangeMatrix(rect, false).map(r => r.join('\t')).join('\n');
    clip.current = { text, raw: rangeMatrix(rect, true) };
    e.clipboardData.setData('text/plain', text);
    if (cut) clearRange();
  };
  const onPaste = (e: React.ClipboardEvent) => {
    if (editing) return;
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    if (!text) return;
    const grid = clip.current && clip.current.text === text ? clip.current.raw : parseClipboardGrid(text);
    update(s => {
      const m = new Map<string, string>();
      grid.forEach((row, i) => row.forEach((v, j) => m.set(cellKey(rect.r1 + i, rect.c1 + j), v)));
      const needRows = rect.r1 + grid.length + 10; const needCols = rect.c1 + Math.max(...grid.map(g => g.length)) + 2;
      return { ...setRaw(s, m), rows: Math.max(s.rows, needRows), cols: Math.max(s.cols, needCols) };
    });
    setSel({ anchor: { r: rect.r1, c: rect.c1 }, focus: { r: rect.r1 + grid.length - 1, c: rect.c1 + Math.max(...grid.map(g => g.length)) - 1 } });
  };

  function onGridKey(e: React.KeyboardEvent) {
    if (editing) return;
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key;
    if (mod) {
      const key = k.toLowerCase();
      if (key === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      else if (key === 'y') { e.preventDefault(); redo(); }
      else if (key === 'b') { e.preventDefault(); toggle('b'); }
      else if (key === 'i') { e.preventDefault(); toggle('i'); }
      else if (key === 'u') { e.preventDefault(); toggle('u'); }
      else if (key === 'a') { e.preventDefault(); setSel({ anchor: { r: 0, c: 0 }, focus: { r: Math.max(0, used.rows - 1), c: Math.max(0, used.cols - 1) } }); }
      else if (key === 's') { e.preventDefault(); void persist().then(ok => ok && toast('Saved')); }
      else if (key === 'f') { e.preventDefault(); setFindOpen(true); }
      else if (key === 'p') { e.preventDefault(); printSheet(); }
      else if (key === '/') { e.preventDefault(); setModal('keys'); }
      else if (k === 'ArrowDown') { e.preventDefault(); setSel(s => { const f = { r: Math.max(0, used.rows - 1), c: s.focus.c }; return e.shiftKey ? { anchor: s.anchor, focus: f } : { anchor: f, focus: f }; }); }
      else if (k === 'ArrowUp') { e.preventDefault(); setSel(s => { const f = { r: 0, c: s.focus.c }; return e.shiftKey ? { anchor: s.anchor, focus: f } : { anchor: f, focus: f }; }); }
      else if (k === 'ArrowRight') { e.preventDefault(); setSel(s => { const f = { r: s.focus.r, c: Math.max(0, used.cols - 1) }; return e.shiftKey ? { anchor: s.anchor, focus: f } : { anchor: f, focus: f }; }); }
      else if (k === 'ArrowLeft') { e.preventDefault(); setSel(s => { const f = { r: s.focus.r, c: 0 }; return e.shiftKey ? { anchor: s.anchor, focus: f } : { anchor: f, focus: f }; }); }
      return;
    }
    if (k === 'ArrowDown') { e.preventDefault(); move(1, 0, e.shiftKey); }
    else if (k === 'ArrowUp') { e.preventDefault(); move(-1, 0, e.shiftKey); }
    else if (k === 'ArrowRight') { e.preventDefault(); move(0, 1, e.shiftKey); }
    else if (k === 'ArrowLeft') { e.preventDefault(); move(0, -1, e.shiftKey); }
    else if (k === 'Tab') { e.preventDefault(); move(0, e.shiftKey ? -1 : 1); }
    else if (k === 'Enter') { e.preventDefault(); if (e.shiftKey) move(-1, 0); else startEdit(); }
    else if (k === 'F2') { e.preventDefault(); startEdit(); }
    else if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); clearRange(); }
    else if (k === 'Home') { e.preventDefault(); setSel({ anchor: { r: active.r, c: 0 }, focus: { r: active.r, c: 0 } }); }
    else if (k === 'PageDown') { e.preventDefault(); move(Math.floor(viewH / ROW_H) - 2, 0, e.shiftKey); }
    else if (k === 'PageUp') { e.preventDefault(); move(-(Math.floor(viewH / ROW_H) - 2), 0, e.shiftKey); }
    else if (k.length === 1 && !e.altKey) { e.preventDefault(); startEdit(k); }
  }

  /* ------------------------------ actions ------------------------------ */
  const autoSum = () => {
    let { r2: r } = rect; const c = rect.c1;
    if (rect.r1 === rect.r2 && rect.c1 === rect.c2) {
      let top = r - 1;
      while (top >= 0 && typeof calc.value(sheet, top, c) === 'number') top--;
      if (top === r - 1) { startEdit('=SUM('); return; }
      update(s => setRaw(s, new Map([[cellKey(r, c), `=SUM(${cellLabel(top + 1, c)}:${cellLabel(r - 1, c)})`]])));
    } else {
      r = rect.r2 + 1;
      update(s => { const m = new Map<string, string>(); for (let cc = rect.c1; cc <= rect.c2; cc++) m.set(cellKey(r, cc), `=SUM(${cellLabel(rect.r1, cc)}:${cellLabel(rect.r2, cc)})`); return setRaw(s, m); });
    }
  };
  const insertFn = (fn: string) => { setModal(null); setEditing({ r: active.r, c: active.c, value: `=${fn}(`, source: 'cell' }); };
  const sortBy = (dir: 1 | -1) => {
    const header = sheet.freezeRow ? 1 : 0;
    const area: Rect = rect.r1 === rect.r2 ? { r1: header, r2: Math.max(header, used.rows - 1), c1: 0, c2: Math.max(0, used.cols - 1) } : rect;
    update(s => sortRows(s, area, active.c, dir, (r, c) => { const v = calc.value(s, r, c); return isError(v) ? String(v) : v; }));
    toast(`Sorted by column ${colName(active.c)} ${dir === 1 ? 'A → Z' : 'Z → A'}`);
  };
  const addSheet = () => { const s = emptySheet(`Sheet${sheets.length + 1}`); updateAll(all => [...all, s]); setActiveId(s.id); };
  const removeSheet = (id: string) => {
    if (sheets.length === 1) { toast('A workbook needs at least one sheet.', 'info'); return; }
    if (settings.confirmDelete && !window.confirm('Delete this sheet? You can undo with Ctrl+Z.')) return;
    const idx = sheets.findIndex(s => s.id === id);
    updateAll(all => all.filter(s => s.id !== id));
    if (id === activeId) setActiveId(sheets[idx === 0 ? 1 : idx - 1].id);
  };
  const duplicateSheet = (id: string) => { const src = sheets.find(s => s.id === id)!; const copy = { ...src, id: uid(), name: `${src.name} copy`, data: { ...src.data } }; updateAll(all => { const i = all.findIndex(s => s.id === id); return [...all.slice(0, i + 1), copy, ...all.slice(i + 1)]; }); setActiveId(copy.id); };
  const renameSheet = (id: string, value: string) => {
    setRenaming(null);
    const clean = value.trim().replace(/[\\/?*[\]:!']/g, '').slice(0, 31);
    if (!clean || sheets.some(s => s.id !== id && s.name.toLowerCase() === clean.toLowerCase())) { if (clean) toast('Another sheet already has that name.', 'error'); return; }
    updateAll(all => all.map(s => (s.id === id ? { ...s, name: clean } : s)));
  };
  const moveSheet = (id: string, d: number) => updateAll(all => { const i = all.findIndex(s => s.id === id); const j = i + d; if (j < 0 || j >= all.length) return all; const next = [...all]; [next[i], next[j]] = [next[j], next[i]]; return next; });

  const openChart = (type: ChartType = 'bar') => {
    const area = rect.r1 === rect.r2 && rect.c1 === rect.c2 ? { r1: 0, c1: 0, r2: Math.max(0, used.rows - 1), c2: Math.max(0, used.cols - 1) } : rect;
    const m: Scalar[][] = [];
    for (let r = area.r1; r <= area.r2; r++) { const row: Scalar[] = []; for (let c = area.c1; c <= area.c2; c++) row.push(calc.value(sheet, r, c)); m.push(row); }
    if (!m.length) { toast('Select some data first.', 'info'); return; }
    const hasHeader = m[0].some(v => typeof v === 'string' && v !== '') && m.length > 1;
    const body = (hasHeader ? m.slice(1) : m).filter(r => r.some(v => v !== ''));
    const labelCol = body.some(r => typeof r[0] === 'string' && r[0] !== '') && m[0].length > 1;
    const cols = Array.from({ length: m[0].length }, (_, i) => i).filter(i => !(labelCol && i === 0)).filter(i => body.some(r => typeof r[i] === 'number'));
    if (!cols.length) { toast('Charts need at least one column of numbers.', 'info'); return; }
    setChart({
      type,
      title: name,
      data: {
        labels: body.map((r, i) => (labelCol ? String(r[0]) : String(i + 1))),
        series: cols.map(ci => ({ name: hasHeader ? String(m[0][ci]) : `Series ${colName(area.c1 + ci)}`, values: body.map(r => (typeof r[ci] === 'number' ? (r[ci] as number) : 0)) })),
      },
    });
  };
  const downloadChart = (kind: 'svg' | 'png') => {
    const svg = chartRef.current;
    if (!svg) return;
    const xml = new XMLSerializer().serializeToString(svg);
    if (kind === 'svg') { downloadFile(xml, `${name} chart.svg`, 'image/svg+xml'); return; }
    const img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); c.width = 1360; c.height = 760; const ctx = c.getContext('2d')!; ctx.drawImage(img, 0, 0, c.width, c.height); c.toBlob(b => b && downloadFile(b, `${name} chart.png`, 'image/png')); };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  };

  const colorScale = () => {
    const nums: number[] = []; forEachCell(rect, (r, c) => { const v = calc.value(sheet, r, c); if (typeof v === 'number') nums.push(v); });
    if (nums.length < 2) { toast('Select a range with numbers to apply a color scale.', 'info'); return; }
    const lo = Math.min(...nums); const hi = Math.max(...nums);
    update(s => { let next = s; forEachCell(rect, (r, c) => { const v = calc.value(s, r, c); if (typeof v !== 'number') return; const t = hi === lo ? 0.5 : (v - lo) / (hi - lo); const hue = Math.round(t * 120); next = styleRect(next, { r1: r, r2: r, c1: c, c2: c }, st => ({ ...st, bg: `hsl(${hue} 70% 85%)` })); }); return next; });
    toast('Color scale applied — red is lowest, green is highest');
  };
  const highlightDupes = () => {
    const seen = new Map<string, number>(); forEachCell(rect, (r, c) => { const d = display(r, c); if (d) seen.set(d, (seen.get(d) ?? 0) + 1); });
    let count = 0;
    update(s => { let next = s; forEachCell(rect, (r, c) => { const d = display(r, c); if (d && (seen.get(d) ?? 0) > 1) { count++; next = styleRect(next, { r1: r, r2: r, c1: c, c2: c }, st => ({ ...st, bg: '#ffe3e3' })); } }); return next; });
    setTimeout(() => toast(count ? `${count} duplicate cells highlighted` : 'No duplicates found in the selection', count ? 'success' : 'info'), 0);
  };
  const trimCells = () => update(s => { const m = new Map<string, string>(); forEachCell(rect.r1 === rect.r2 && rect.c1 === rect.c2 ? { r1: 0, c1: 0, r2: used.rows - 1, c2: used.cols - 1 } : rect, (r, c) => { const cell = s.data[cellKey(r, c)]; if (cell && !cell.formula && cell.value !== cell.value.trim().replace(/\s+/g, ' ')) m.set(cellKey(r, c), cell.value.trim().replace(/\s+/g, ' ')); }); return setRaw(s, m); });
  const removeDuplicateRows = () => {
    const header = sheet.freezeRow ? 1 : 0;
    const seen = new Set<string>(); const keep: number[] = [];
    for (let r = header; r < used.rows; r++) { const key = Array.from({ length: used.cols }, (_, c) => rawOf(sheet.data[cellKey(r, c)])).join('\u0001'); if (!seen.has(key)) { seen.add(key); keep.push(r); } }
    const removed = used.rows - header - keep.length;
    if (!removed) { toast('No duplicate rows found', 'info'); return; }
    update(s => { const data = { ...s.data }; for (let r = header; r < used.rows; r++) for (let c = 0; c < used.cols; c++) delete data[cellKey(r, c)]; keep.forEach((src, i) => { for (let c = 0; c < used.cols; c++) { const cell = s.data[cellKey(src, c)]; if (cell) data[cellKey(header + i, c)] = cell; } }); return { ...s, data }; });
    toast(`${removed} duplicate row${removed === 1 ? '' : 's'} removed`);
  };

  async function exportAs(kind: 'xlsx' | 'csv' | 'tsv') {
    try {
      if (kind === 'xlsx') { const { exportXLSX } = await import('../../lib/xlsx'); downloadFile(await exportXLSX(sheets), `${name}.xlsx`); }
      else { const m = Array.from({ length: used.rows }, (_, r) => Array.from({ length: used.cols }, (_, c) => { const v = calc.value(sheet, r, c); return isError(v) ? v.code : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : String(v); })); downloadFile(toCSV(m, kind === 'csv' ? ',' : '\t'), `${name}${sheets.length > 1 ? ` - ${sheet.name}` : ''}.${kind}`, 'text/csv'); }
      toast(`Exported ${name}.${kind}`);
    } catch { toast('Export failed. Please try again.', 'error'); }
  }
  function printSheet() {
    const holder = document.createElement('div');
    holder.className = 'print-area print-sheet';
    const rows = Array.from({ length: used.rows }, (_, r) => `<tr>${Array.from({ length: used.cols }, (_, c) => { const st = sheet.data[cellKey(r, c)]?.style; const css = [st?.b && 'font-weight:700', st?.i && 'font-style:italic', st?.align && `text-align:${st.align}`, st?.bg && !st.bg.startsWith('var') && `background:${st.bg}`, st?.color && `color:${st.color}`].filter(Boolean).join(';'); return `<td style="${css}">${escapeHTML(display(r, c))}</td>`; }).join('')}</tr>`).join('');
    holder.innerHTML = `<h2>${escapeHTML(name)} — ${escapeHTML(sheet.name)}</h2><table>${rows}</table>`;
    document.body.appendChild(holder);
    document.body.classList.add('print-doc');
    const done = () => { document.body.classList.remove('print-doc'); holder.remove(); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
    window.setTimeout(done, 1500);
  }
  async function openFile() {
    const file = await pickFile('.xlsx,.csv,.tsv');
    if (!file) return;
    try { const next = await importToDocument(file); if (await saveDoc(next)) navigate(`/app/sheet/${next.id}`); } catch (e) { toast(e instanceof Error ? e.message : 'Could not open that file.', 'error'); }
  }
  async function importAsSheet() {
    const file = await pickFile('.xlsx,.csv,.tsv');
    if (!file) return;
    try {
      const next = await importToDocument(file);
      if (next.type !== 'spreadsheet') return;
      const added = next.sheets.map(s => ({ ...s, name: sheets.some(x => x.name === s.name) ? `${s.name} (${next.name})`.slice(0, 31) : s.name }));
      updateAll(all => [...all, ...added]); setActiveId(added[0].id); toast(`Imported ${added.length} sheet${added.length === 1 ? '' : 's'}`);
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not import that file.', 'error'); }
  }
  async function duplicateBook() {
    await persist();
    const copy = newSpreadsheet(`${name} (copy)`, sheets.map(s => ({ ...s, id: uid() })));
    if (await saveDoc(copy)) navigate(`/app/sheet/${copy.id}`);
  }

  useCommands('sheet-editor', useMemo(() => [
    { id: 'sh-save', label: 'Save spreadsheet', group: 'Spreadsheet', hint: 'Ctrl+S', run: () => void persist().then(ok => ok && toast('Saved')) },
    { id: 'sh-xlsx', label: 'Export as Excel (.xlsx)', group: 'Spreadsheet', run: () => void exportAs('xlsx') },
    { id: 'sh-csv', label: 'Export current sheet as CSV', group: 'Spreadsheet', run: () => void exportAs('csv') },
    { id: 'sh-chart', label: 'Create chart from selection', group: 'Spreadsheet', run: () => openChart('bar') },
    { id: 'sh-lens', label: 'Toggle Data Lens', group: 'Spreadsheet', keywords: 'insights profile statistics', run: () => setLens(v => !v) },
    { id: 'sh-sum', label: 'AutoSum', group: 'Spreadsheet', run: autoSum },
    { id: 'sh-filter', label: 'Toggle filters', group: 'Spreadsheet', run: () => setFilters(f => (f ? null : {})) },
    { id: 'sh-addsheet', label: 'Add sheet', group: 'Spreadsheet', run: addSheet },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [persist]));

  /* ----------------------------- selection ----------------------------- */
  useEffect(() => { const up = () => { dragging.current = false; }; window.addEventListener('mouseup', up); return () => window.removeEventListener('mouseup', up); }, []);
  const onCellDown = (e: React.MouseEvent, r: number, c: number) => {
    if (e.button !== 0) return;
    if (editing && editing.value.startsWith('=') && (editing.r !== r || editing.c !== c)) {
      // Formula-building: clicking a cell inserts its reference.
      e.preventDefault();
      setEditing(ed => ed && { ...ed, value: ed.value + cellLabel(r, c) });
      return;
    }
    if (editing) commitEdit();
    dragging.current = true;
    setSel(s => (e.shiftKey ? { anchor: s.anchor, focus: { r, c } } : { anchor: { r, c }, focus: { r, c } }));
    gridRef.current?.focus({ preventScroll: true });
  };
  const onCellEnter = (r: number, c: number) => { if (dragging.current) setSel(s => ({ anchor: s.anchor, focus: { r, c } })); };
  const selectCol = (c: number, e: React.MouseEvent) => setSel(s => (e.shiftKey ? { anchor: { r: 0, c: s.anchor.c }, focus: { r: sheet.rows - 1, c } } : { anchor: { r: 0, c }, focus: { r: sheet.rows - 1, c } }));
  const selectRow = (r: number, e: React.MouseEvent) => setSel(s => (e.shiftKey ? { anchor: { r: s.anchor.r, c: 0 }, focus: { r, c: sheet.cols - 1 } } : { anchor: { r, c: 0 }, focus: { r, c: sheet.cols - 1 } }));

  const startResize = (e: React.MouseEvent, c: number) => {
    e.preventDefault(); e.stopPropagation();
    const x0 = e.clientX; const w0 = colW(c);
    const onMove = (ev: MouseEvent) => { const w = Math.max(40, Math.min(600, w0 + ev.clientX - x0)); setSheets(all => all.map(s => (s.id === activeId ? { ...s, colWidths: { ...s.colWidths, [c]: w } } : s))); };
    const onUp = () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); markDirty(); };
    window.addEventListener('mousemove', onMove); window.addEventListener('mouseup', onUp);
  };
  const autoFit = (c: number) => {
    let max = 60;
    const ctx = document.createElement('canvas').getContext('2d')!; ctx.font = '13px system-ui';
    for (let r = 0; r < Math.min(used.rows, 2000); r++) max = Math.max(max, ctx.measureText(display(r, c)).width + 22);
    setSheets(all => all.map(s => (s.id === activeId ? { ...s, colWidths: { ...s.colWidths, [c]: Math.min(500, Math.ceil(max)) } } : s))); markDirty();
  };

  const runFind = () => {
    const q = findQ.toLowerCase();
    if (!q) return;
    const order: Pos[] = [];
    for (let r = 0; r < used.rows; r++) for (let c = 0; c < used.cols; c++) order.push({ r, c });
    const startIdx = order.findIndex(p => p.r === active.r && p.c === active.c);
    for (let i = 1; i <= order.length; i++) {
      const p = order[(startIdx + i) % order.length];
      if (display(p.r, p.c).toLowerCase().includes(q) || rawOf(sheet.data[cellKey(p.r, p.c)]).toLowerCase().includes(q)) { setSel({ anchor: p, focus: p }); return; }
    }
    toast('No matching cells', 'info');
  };

  /* ----------------------------- rendering ----------------------------- */
  const selStats = useMemo(() => {
    if (rect.r1 === rect.r2 && rect.c1 === rect.c2) return null;
    let sum = 0; let count = 0; let nums = 0; let min = Infinity; let max = -Infinity;
    const r2 = Math.min(rect.r2, used.rows - 1); const c2 = Math.min(rect.c2, used.cols - 1);
    for (let r = rect.r1; r <= r2; r++) for (let c = rect.c1; c <= c2; c++) { const v = calc.value(sheet, r, c); if (v !== '') count++; if (typeof v === 'number') { nums++; sum += v; min = Math.min(min, v); max = Math.max(max, v); } }
    return { sum, count, nums, avg: nums ? sum / nums : 0, min, max };
  }, [rect.r1, rect.r2, rect.c1, rect.c2, calc, sheet, used]); // eslint-disable-line react-hooks/exhaustive-deps

  const profiles = useMemo(() => (lens ? profileColumns(sheetToMatrix({ ...sheet, data: Object.fromEntries(Object.entries(sheet.data).map(([k, cell]) => { const [r, c] = k.split(':').map(Number); return [k, { value: display(r, c) }]; })) }), true) : []), [lens, sheet, display]);

  const renderCell = (r: number, c: number, frozen = false) => {
    const key = cellKey(r, c);
    const cell = sheet.data[key];
    const st = cell?.style;
    const isEditing = editing && editing.r === r && editing.c === c;
    const selected = inRect(rect, r, c);
    const isActive = active.r === r && active.c === c;
    const value = isEditing ? '' : display(r, c);
    const v = isEditing ? '' : calc.value(sheet, r, c);
    const align = st?.align ?? (typeof v === 'number' ? 'right' : typeof v === 'boolean' || isError(v) ? 'center' : 'left');
    const cls = ['cell', selected && 'sel', isActive && 'act', st?.wrap && 'wrap', isError(v) && 'err', sheet.freezeCol && c === 0 && 'fz-col', frozen && 'fz-row'].filter(Boolean).join(' ');
    return (
      <td key={c} className={cls} data-k={key} onMouseDown={e => onCellDown(e, r, c)} onMouseEnter={() => onCellEnter(r, c)} onDoubleClick={() => { setSel({ anchor: { r, c }, focus: { r, c } }); setEditing({ r, c, value: rawOf(cell), source: 'cell' }); }}
        style={{ textAlign: align, fontWeight: st?.b ? 700 : undefined, fontStyle: st?.i ? 'italic' : undefined, textDecoration: [st?.u && 'underline', st?.s && 'line-through'].filter(Boolean).join(' ') || undefined, color: st?.color ?? (st?.bg && !st.bg.startsWith('var') ? '#1f1b16' : undefined), background: st?.bg, left: sheet.freezeCol && c === 0 ? ROWHEAD_W : undefined }}
        title={isError(v) ? `${v.code} — ${errorHelp(v.code)}` : undefined}>
        {isEditing ? (
          <input className="cell-input" autoFocus={editing!.source === 'cell'} value={editing!.value} onChange={e => setEditing(ed => ed && { ...ed, value: e.target.value })} spellCheck={false}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commitEdit(e.shiftKey ? 'up' : 'down'); } else if (e.key === 'Tab') { e.preventDefault(); commitEdit(e.shiftKey ? 'left' : 'right'); } else if (e.key === 'Escape') { e.preventDefault(); cancelEdit(); } }} />
        ) : value}
      </td>
    );
  };

  const cols = Array.from({ length: sheet.cols }, (_, c) => c);
  const totalW = ROWHEAD_W + cols.reduce((a, c) => a + colW(c), 0);
  const statusLabel = status === 'saving' ? 'Saving…' : status === 'unsaved' ? (settings.autosave ? 'Saving soon…' : 'Unsaved changes') : `Saved to this device · ${new Date(savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  const rawActive = editing ? editing.value : rawOf(sheet.data[cellKey(active.r, active.c)]);
  const fmtValue = activeStyle.fmt ?? 'general';
  const fnMatches = FUNCTION_NAMES.filter(f => f.includes(fnQuery.toUpperCase()));

  const menus: MenuDef[] = [
    { label: 'File', items: [
      { label: 'New spreadsheet', onClick: () => void (async () => { const d = newSpreadsheet(); if (await saveDoc(d)) navigate(`/app/sheet/${d.id}`); })() },
      { label: 'Open file…', onClick: () => void openFile() },
      { label: 'Import file as new sheet…', onClick: () => void importAsSheet() },
      { label: 'Make a copy', onClick: () => void duplicateBook() },
      'sep',
      { label: 'Download Excel (.xlsx)', onClick: () => void exportAs('xlsx') },
      { label: 'Download CSV (current sheet)', onClick: () => void exportAs('csv') },
      { label: 'Download TSV (current sheet)', onClick: () => void exportAs('tsv') },
      { label: 'Download PDF / Print', shortcut: 'Ctrl+P', onClick: printSheet },
      'sep',
      { label: 'Back to all files', onClick: () => navigate('/app') },
    ] },
    { label: 'Edit', items: [
      { label: 'Undo', shortcut: 'Ctrl+Z', onClick: undo, disabled: !past.current.length },
      { label: 'Redo', shortcut: 'Ctrl+Y', onClick: redo, disabled: !future.current.length },
      'sep',
      { label: 'Cut / Copy / Paste: use keyboard', shortcut: 'Ctrl+X/C/V', onClick: () => toast('Use Ctrl+X, Ctrl+C and Ctrl+V. Data copied here pastes into Excel and Google Sheets too.', 'info') },
      { label: 'Select all data', shortcut: 'Ctrl+A', onClick: () => setSel({ anchor: { r: 0, c: 0 }, focus: { r: Math.max(0, used.rows - 1), c: Math.max(0, used.cols - 1) } }) },
      { label: 'Delete values', shortcut: 'Del', onClick: clearRange },
      'sep',
      { label: 'Find', shortcut: 'Ctrl+F', onClick: () => setFindOpen(true) },
    ] },
    { label: 'View', items: [
      { label: 'Freeze header row', checked: !!sheet.freezeRow, onClick: () => update(s => ({ ...s, freezeRow: !s.freezeRow })) },
      { label: 'Freeze first column', checked: !!sheet.freezeCol, onClick: () => update(s => ({ ...s, freezeCol: !s.freezeCol })) },
      { label: 'Data Lens panel', checked: lens, onClick: () => setLens(v => !v) },
      { label: 'Filter row', checked: !!filters, onClick: () => setFilters(f => (f ? null : {})) },
    ] },
    { label: 'Insert', items: [
      { label: 'Row above', onClick: () => update(s => insertRows(s, rect.r1, rect.r2 - rect.r1 + 1)) },
      { label: 'Row below', onClick: () => update(s => insertRows(s, rect.r2 + 1, rect.r2 - rect.r1 + 1)) },
      { label: 'Column left', onClick: () => update(s => insertCols(s, rect.c1, rect.c2 - rect.c1 + 1)) },
      { label: 'Column right', onClick: () => update(s => insertCols(s, rect.c2 + 1, rect.c2 - rect.c1 + 1)) },
      'sep',
      { label: 'Chart', onClick: () => openChart('bar') },
      { label: 'Function…', onClick: () => setModal('functions') },
      { label: 'New sheet', onClick: addSheet },
      { label: 'Current date', onClick: () => update(s => setRaw(s, new Map([[cellKey(active.r, active.c), new Date().toISOString().slice(0, 10)]]))) },
    ] },
    { label: 'Format', items: [
      { label: 'Automatic', checked: fmtValue === 'general', onClick: () => style(st => ({ ...st, fmt: undefined, decimals: undefined })) },
      { label: 'Number  1,000.12', checked: fmtValue === 'number', onClick: () => style(st => ({ ...st, fmt: 'number' })) },
      { label: `Currency  ${formatValue(1000.12, { fmt: 'currency' }, settings.currency)}`, checked: fmtValue === 'currency', onClick: () => style(st => ({ ...st, fmt: 'currency' })) },
      { label: 'Percent  10.12%', checked: fmtValue === 'percent', onClick: () => style(st => ({ ...st, fmt: 'percent', decimals: st.decimals ?? 2 })) },
      { label: 'Date', checked: fmtValue === 'date', onClick: () => style(st => ({ ...st, fmt: 'date' })) },
      'sep',
      { label: 'Bold', shortcut: 'Ctrl+B', checked: !!activeStyle.b, onClick: () => toggle('b') },
      { label: 'Italic', shortcut: 'Ctrl+I', checked: !!activeStyle.i, onClick: () => toggle('i') },
      { label: 'Underline', shortcut: 'Ctrl+U', checked: !!activeStyle.u, onClick: () => toggle('u') },
      { label: 'Strikethrough', checked: !!activeStyle.s, onClick: () => toggle('s') },
      { label: 'Wrap text', checked: !!activeStyle.wrap, onClick: () => style(st => ({ ...st, wrap: !activeStyle.wrap })) },
      'sep',
      { label: 'Color scale (heatmap)', onClick: colorScale },
      { label: 'Highlight duplicates', onClick: highlightDupes },
      { label: 'Clear formatting', onClick: () => style(() => ({})) },
    ] },
    { label: 'Data', items: [
      { label: `Sort sheet by column ${colName(active.c)} (A → Z)`, onClick: () => sortBy(1) },
      { label: `Sort sheet by column ${colName(active.c)} (Z → A)`, onClick: () => sortBy(-1) },
      { label: filters ? 'Remove filter' : 'Create a filter', onClick: () => setFilters(f => (f ? null : {})) },
      'sep',
      { label: 'Remove duplicate rows', onClick: removeDuplicateRows },
      { label: 'Trim whitespace', onClick: trimCells },
      'sep',
      { label: 'Delete selected rows', onClick: () => update(s => deleteRows(s, rect.r1, Math.min(rect.r2, s.rows - 1) - rect.r1 + 1)) },
      { label: 'Delete selected columns', onClick: () => update(s => deleteCols(s, rect.c1, Math.min(rect.c2, s.cols - 1) - rect.c1 + 1)) },
      { label: 'Add 100 rows', onClick: () => update(s => ({ ...s, rows: s.rows + 100 })) },
      { label: 'Add 10 columns', onClick: () => update(s => ({ ...s, cols: Math.min(200, s.cols + 10) })) },
    ] },
    { label: 'Tools', items: [
      { label: 'Data Lens insights', onClick: () => setLens(true) },
      { label: 'AutoSum', onClick: autoSum },
      { label: 'Preferences…', onClick: () => navigate('/app/settings') },
    ] },
    { label: 'Help', items: [
      { label: 'Keyboard shortcuts', shortcut: 'Ctrl+/', onClick: () => setModal('keys') },
      { label: 'Function list', onClick: () => setModal('functions') },
      { label: 'Command palette', shortcut: 'Ctrl+K', onClick: () => setPaletteOpen(true) },
      { label: 'User manual', onClick: () => navigate('/guide') },
    ] },
  ];

  const sep = <span className="tsep" aria-hidden="true" />;
  return (
    <div className="editor-shell sheet-shell">
      <header className="docs-header">
        <button className="docs-home" onClick={() => navigate('/app')} title="All files" aria-label="All files"><span className="file-icon sheet"><FileSpreadsheet size={18} /></span></button>
        <div className="docs-titlebox">
          <div className="docs-title-row">
            <input className="title-input" value={name} onChange={e => setName(e.target.value)} aria-label="Spreadsheet name" spellCheck={false} />
            <span className={`save-pill ${status}`} title={statusLabel}>{status === 'saving' ? <Loader2 size={14} className="spin" /> : status === 'saved' ? <CheckCircle2 size={15} /> : <span className="dot" />}<span className="save-text">{statusLabel}</span></span>
          </div>
          <MenuBar menus={menus} />
        </div>
        <div className="docs-actions">
          <button className={`icon-btn lens-toggle ${lens ? 'on' : ''}`} onClick={() => setLens(v => !v)} title="Data Lens" aria-label="Toggle Data Lens"><Sparkles size={18} /></button>
          <button className="btn btn-pill" onClick={() => void exportAs('xlsx')}><Download size={16} /> Download</button>
        </div>
      </header>

      <div className="docs-toolbar" role="toolbar" aria-label="Spreadsheet formatting">
        <ToolButton icon={<Search size={16} />} label="Find" shortcut="Ctrl+F" onClick={() => setFindOpen(true)} />
        <ToolButton icon={<Undo2 size={16} />} label="Undo" shortcut="Ctrl+Z" onClick={undo} />
        <ToolButton icon={<Redo2 size={16} />} label="Redo" shortcut="Ctrl+Y" onClick={redo} />
        <ToolButton icon={<Printer size={16} />} label="Print" shortcut="Ctrl+P" onClick={printSheet} />
        {sep}
        <ToolButton icon={<DollarSign size={16} />} label="Format as currency" active={fmtValue === 'currency'} onClick={() => style(st => ({ ...st, fmt: st.fmt === 'currency' ? undefined : 'currency' }))} />
        <ToolButton icon={<Percent size={16} />} label="Format as percent" active={fmtValue === 'percent'} onClick={() => style(st => ({ ...st, fmt: st.fmt === 'percent' ? undefined : 'percent' }))} />
        <button type="button" className="tb txt" onMouseDown={e => e.preventDefault()} title="Decrease decimal places" onClick={() => style(st => ({ ...st, decimals: Math.max(0, (st.decimals ?? 2) - 1) }))}>.0←</button>
        <button type="button" className="tb txt" onMouseDown={e => e.preventDefault()} title="Increase decimal places" onClick={() => style(st => ({ ...st, decimals: Math.min(10, (st.decimals ?? 0) + 1) }))}>.00→</button>
        <select className="tsel" aria-label="Number format" value={fmtValue} onChange={e => style(st => ({ ...st, fmt: e.target.value === 'general' ? undefined : e.target.value as CellStyle['fmt'] }))}>
          <option value="general">123 Automatic</option><option value="number">Number</option><option value="currency">Currency</option><option value="percent">Percent</option><option value="date">Date</option><option value="text">Plain text</option>
        </select>
        {sep}
        <ToolButton icon={<Bold size={16} />} label="Bold" shortcut="Ctrl+B" active={!!activeStyle.b} onClick={() => toggle('b')} />
        <ToolButton icon={<Italic size={16} />} label="Italic" shortcut="Ctrl+I" active={!!activeStyle.i} onClick={() => toggle('i')} />
        <ToolButton icon={<Underline size={16} />} label="Underline" shortcut="Ctrl+U" active={!!activeStyle.u} onClick={() => toggle('u')} />
        <ToolButton icon={<Strikethrough size={16} />} label="Strikethrough" active={!!activeStyle.s} onClick={() => toggle('s')} />
        <Popover label="Text color" icon={<Baseline size={16} />} trigger={<></>}>{close => <div className="swatches">{COLORS.map(c => <button key={c} style={{ background: c }} aria-label={`Text ${c}`} onClick={() => { style(st => ({ ...st, color: c === '#1f1b16' ? undefined : c })); close(); }} />)}</div>}</Popover>
        <Popover label="Fill color" icon={<PaintBucket size={16} />} trigger={<></>}>{close => <div className="swatches">{FILLS.map(c => <button key={c || 'none'} className={c ? '' : 'none'} style={{ background: c || 'transparent' }} aria-label={c ? `Fill ${c}` : 'No fill'} onClick={() => { style(st => ({ ...st, bg: c || undefined })); close(); }} />)}</div>}</Popover>
        {sep}
        <ToolButton icon={<AlignLeft size={16} />} label="Align left" active={activeStyle.align === 'left'} onClick={() => style(st => ({ ...st, align: 'left' }))} />
        <ToolButton icon={<AlignCenter size={16} />} label="Align center" active={activeStyle.align === 'center'} onClick={() => style(st => ({ ...st, align: 'center' }))} />
        <ToolButton icon={<AlignRight size={16} />} label="Align right" active={activeStyle.align === 'right'} onClick={() => style(st => ({ ...st, align: 'right' }))} />
        <ToolButton icon={<WrapText size={16} />} label="Wrap text" active={!!activeStyle.wrap} onClick={() => style(st => ({ ...st, wrap: !activeStyle.wrap }))} />
        <ToolButton icon={<Eraser size={16} />} label="Clear formatting" onClick={() => style(() => ({}))} />
        {sep}
        <ToolButton icon={<Sigma size={16} />} label="AutoSum" onClick={autoSum} />
        <Popover label="Functions" trigger={<span className="fx">fx</span>}>{close => <div className="menu">{POPULAR.map(f => <button key={f} onClick={() => { insertFn(f); close(); }}>{f}</button>)}<button onClick={() => { setModal('functions'); close(); }}>More functions…</button></div>}</Popover>
        <ToolButton icon={<ArrowDownAZ size={16} />} label="Sort A → Z" onClick={() => sortBy(1)} />
        <ToolButton icon={<ArrowUpZA size={16} />} label="Sort Z → A" onClick={() => sortBy(-1)} />
        <ToolButton icon={<Filter size={16} />} label="Filter" active={!!filters} onClick={() => setFilters(f => (f ? null : {}))} />
        <ToolButton icon={<BarChart3 size={16} />} label="Insert chart" onClick={() => openChart('bar')} />
        <ToolButton icon={<Snowflake size={16} />} label="Freeze header row" active={!!sheet.freezeRow} onClick={() => update(s => ({ ...s, freezeRow: !s.freezeRow }))} />
      </div>

      <div className="formula-bar">
        <input className="name-box" aria-label="Name box" key={`${rect.r1}-${rect.c1}-${rect.r2}-${rect.c2}`} defaultValue={rect.r1 === rect.r2 && rect.c1 === rect.c2 ? cellLabel(active.r, active.c) : `${cellLabel(rect.r1, rect.c1)}:${cellLabel(rect.r2, rect.c2)}`}
          onKeyDown={e => { if (e.key === 'Enter') { const [a, b] = e.currentTarget.value.split(':').map(parseCellLabel).map(p => (p ? { r: p.row, c: p.col } : null)); if (a) { setSel({ anchor: a, focus: b ?? a }); gridRef.current?.focus(); } else toast('Enter a cell like B7 or a range like A1:C10', 'info'); } }} />
        <span className="fx-label">fx</span>
        <input className="formula-input" aria-label="Formula bar" value={rawActive} spellCheck={false}
          onFocus={() => { if (!editing) setEditing({ r: active.r, c: active.c, value: rawActive, source: 'bar' }); }}
          onChange={e => setEditing({ r: active.r, c: active.c, value: e.target.value, source: 'bar' })}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commitEdit('down'); } else if (e.key === 'Escape') cancelEdit(); else if (e.key === 'Tab') { e.preventDefault(); commitEdit('right'); } }}
          onBlur={() => { if (editing?.source === 'bar') commitEdit(); }} />
      </div>
      {findOpen && (
        <div className="find-bar compact">
          <div className="find-row">
            <input autoFocus value={findQ} onChange={e => setFindQ(e.target.value)} placeholder="Find in sheet" aria-label="Find in sheet" onKeyDown={e => { if (e.key === 'Enter') runFind(); if (e.key === 'Escape') setFindOpen(false); }} />
            <button className="btn btn-ghost btn-sm" onClick={runFind}>Find next</button>
            <button className="tb" onClick={() => setFindOpen(false)} aria-label="Close find"><X size={15} /></button>
          </div>
        </div>
      )}

      <div className="editor-body">
        <div className={`grid-scroll ${settings.gridlines ? '' : 'no-lines'}`} ref={gridRef} tabIndex={0} onKeyDown={onGridKey} onScroll={e => setScrollTop(e.currentTarget.scrollTop)}
          onCopy={e => onCopy(e)} onCut={e => onCopy(e, true)} onPaste={onPaste} aria-label={`${sheet.name} grid`} role="grid" aria-rowcount={sheet.rows} aria-colcount={sheet.cols}>
          <table className="grid" style={{ width: totalW }}>
            <colgroup><col style={{ width: ROWHEAD_W }} />{cols.map(c => <col key={c} style={{ width: colW(c) }} />)}</colgroup>
            <thead>
              <tr className="col-heads">
                <th className="corner" onClick={() => setSel({ anchor: { r: 0, c: 0 }, focus: { r: sheet.rows - 1, c: sheet.cols - 1 } })} aria-label="Select all" />
                {cols.map(c => (
                  <th key={c} className={`${c >= rect.c1 && c <= rect.c2 ? 'hl' : ''} ${sheet.freezeCol && c === 0 ? 'fz-col' : ''}`} style={{ left: sheet.freezeCol && c === 0 ? ROWHEAD_W : undefined }} onMouseDown={e => selectCol(c, e)}>
                    {colName(c)}<span className="col-resizer" onMouseDown={e => startResize(e, c)} onDoubleClick={() => autoFit(c)} title="Drag to resize, double-click to fit" />
                  </th>
                ))}
              </tr>
              {filters && (
                <tr className="filter-row">
                  <th className="row-head"><Filter size={12} /></th>
                  {cols.map(c => <th key={c} className={sheet.freezeCol && c === 0 ? 'fz-col' : ''} style={{ left: sheet.freezeCol && c === 0 ? ROWHEAD_W : undefined }}><input aria-label={`Filter column ${colName(c)}`} placeholder={c < used.cols ? 'Filter…' : ''} value={filters[c] ?? ''} onChange={e => setFilters(f => ({ ...f, [c]: e.target.value }))} /></th>)}
                </tr>
              )}
              {sheet.freezeRow && (
                <tr className="frozen-row">
                  <th className={`row-head ${0 >= rect.r1 && 0 <= rect.r2 ? 'hl' : ''}`} onMouseDown={e => selectRow(0, e)}>1</th>
                  {cols.map(c => renderCell(0, c, true))}
                </tr>
              )}
            </thead>
            <tbody>
              {start > 0 && <tr style={{ height: start * ROW_H }} aria-hidden="true"><td colSpan={sheet.cols + 1} className="spacer" /></tr>}
              {rowList.slice(start, end).map(r => (
                <tr key={r} style={{ height: ROW_H }}>
                  <th className={`row-head ${r >= rect.r1 && r <= rect.r2 ? 'hl' : ''}`} onMouseDown={e => selectRow(r, e)}>{r + 1}</th>
                  {cols.map(c => renderCell(r, c))}
                </tr>
              ))}
              {end < rowList.length && <tr style={{ height: (rowList.length - end) * ROW_H }} aria-hidden="true"><td colSpan={sheet.cols + 1} className="spacer" /></tr>}
            </tbody>
          </table>
        </div>
        {lens && (
          <aside className="lens" aria-label="Data Lens">
            <header className="lens-head"><span className="lens-title"><Sparkles size={16} /> Data Lens</span><span className="lens-badge">On-device</span><button className="icon-btn" onClick={() => setLens(false)} aria-label="Close Data Lens"><X size={16} /></button></header>
            <div className="lens-section">
              <h4>Selection {rect.r1 === rect.r2 && rect.c1 === rect.c2 ? cellLabel(active.r, active.c) : `${cellLabel(rect.r1, rect.c1)}:${cellLabel(rect.r2, rect.c2)}`}</h4>
              {selStats ? (
                <div className="lens-grid">
                  <div><strong>{nf(selStats.sum)}</strong><span>Sum</span></div><div><strong>{nf(selStats.avg)}</strong><span>Average</span></div>
                  <div><strong>{selStats.count}</strong><span>Count</span></div><div><strong>{selStats.nums ? nf(selStats.min) : '—'}</strong><span>Min</span></div>
                  <div><strong>{selStats.nums ? nf(selStats.max) : '—'}</strong><span>Max</span></div><div><strong>{selStats.nums}</strong><span>Numbers</span></div>
                </div>
              ) : <p className="muted-sm">Select a range (drag or Shift+click) to see live statistics.</p>}
            </div>
            <div className="lens-section">
              <h4>Instant visuals</h4>
              <div className="chart-picks">{(['bar', 'line', 'area', 'pie'] as ChartType[]).map(t => <button key={t} className="chip-btn" onClick={() => openChart(t)}>{t[0].toUpperCase() + t.slice(1)} chart</button>)}</div>
              <button className="btn btn-ghost btn-sm full" onClick={colorScale}>Apply color scale to selection</button>
              <button className="btn btn-ghost btn-sm full" onClick={highlightDupes}>Highlight duplicate values</button>
              <button className="btn btn-ghost btn-sm full" onClick={removeDuplicateRows}>Remove duplicate rows</button>
            </div>
            <div className="lens-section">
              <h4>Column profile</h4>
              {profiles.filter(p => p.kind !== 'empty').length ? profiles.filter(p => p.kind !== 'empty').map(p => (
                <button key={p.index} className="profile" onClick={() => setSel({ anchor: { r: 0, c: p.index }, focus: { r: Math.max(0, used.rows - 1), c: p.index } })}>
                  <div className="profile-head"><strong>{p.header}</strong><span className={`kind kind-${p.kind}`}>{p.kind}</span></div>
                  <div className="profile-meta">{p.filled} values · {p.unique} unique{p.sum !== undefined && <> · avg {formatValue(+p.avg!.toFixed(2))} · range {formatValue(p.min!)}–{formatValue(p.max!)}</>}</div>
                  {p.top && <div className="profile-meta">Top: {p.top.map(t => `${t.value.slice(0, 16)} (${t.count})`).join(', ')}</div>}
                </button>
              )) : <p className="muted-sm">Add data to see each column’s type, spread and most common values.</p>}
            </div>
          </aside>
        )}
      </div>

      <footer className="sheet-footer">
        <button className="icon-btn" onClick={addSheet} title="Add sheet" aria-label="Add sheet"><Plus size={16} /></button>
        <div className="sheet-tabs" role="tablist">
          {sheets.map(s => (
            <div key={s.id} className={`sheet-tab ${s.id === activeId ? 'on' : ''}`} role="tab" aria-selected={s.id === activeId}>
              {renaming === s.id ? (
                <input autoFocus defaultValue={s.name} onBlur={e => renameSheet(s.id, e.target.value)} onKeyDown={e => { if (e.key === 'Enter') renameSheet(s.id, e.currentTarget.value); if (e.key === 'Escape') setRenaming(null); }} aria-label="Sheet name" />
              ) : <button onClick={() => { setActiveId(s.id); setSel({ anchor: { r: 0, c: 0 }, focus: { r: 0, c: 0 } }); setEditing(null); setFilters(null); }} onDoubleClick={() => setRenaming(s.id)}>{s.name}</button>}
              {s.id === activeId && (
                <Popover label="Sheet options" trigger={<></>} className="tab-menu" align="left">{close => (
                  <div className="menu up">
                    <button onClick={() => { setRenaming(s.id); close(); }}>Rename</button>
                    <button onClick={() => { duplicateSheet(s.id); close(); }}>Duplicate</button>
                    <button onClick={() => { moveSheet(s.id, -1); close(); }}>Move left</button>
                    <button onClick={() => { moveSheet(s.id, 1); close(); }}>Move right</button>
                    <button className="danger" onClick={() => { removeSheet(s.id); close(); }}>Delete</button>
                  </div>
                )}</Popover>
              )}
            </div>
          ))}
        </div>
        <span className="grow" />
        {selStats && selStats.nums > 0 ? <span className="sel-stats">Sum: <b>{nf(selStats.sum)}</b> · Average: <b>{nf(selStats.avg)}</b> · Count: <b>{selStats.count}</b></span> : selStats ? <span className="sel-stats">Count: <b>{selStats.count}</b></span> : null}
        <span className="status-private"><ShieldCheck size={13} /> Private</span>
      </footer>

      {chart && (
        <Modal title="Chart" onClose={() => setChart(null)} wide>
          <div className="chart-toolbar">
            <div className="seg">{(['bar', 'line', 'area', 'pie'] as ChartType[]).map(t => <button key={t} className={chart.type === t ? 'on' : ''} onClick={() => setChart(ch => ch && { ...ch, type: t })}>{t[0].toUpperCase() + t.slice(1)}</button>)}</div>
            <input className="chart-title" value={chart.title} onChange={e => setChart(ch => ch && { ...ch, title: e.target.value })} aria-label="Chart title" />
          </div>
          <div className="chart-frame"><Chart ref={chartRef} data={chart.data} type={chart.type} title={chart.title} /></div>
          <div className="modal-actions"><button className="btn btn-ghost" onClick={() => downloadChart('svg')}><Download size={15} /> SVG</button><button className="btn btn-accent" onClick={() => downloadChart('png')}><Download size={15} /> PNG image</button></div>
        </Modal>
      )}
      {modal === 'functions' && (
        <Modal title="Insert function" onClose={() => setModal(null)} wide>
          <input className="field-input" autoFocus placeholder={`Search ${FUNCTION_NAMES.length} functions…`} value={fnQuery} onChange={e => setFnQuery(e.target.value)} aria-label="Search functions" />
          <div className="fn-grid">{fnMatches.map(f => <button key={f} onClick={() => insertFn(f)}><strong>{f}</strong><span>{FN_HELP[f] ?? 'Spreadsheet function'}</span></button>)}</div>
        </Modal>
      )}
      {modal === 'keys' && (
        <Modal title="Keyboard shortcuts" onClose={() => setModal(null)} wide>
          <div className="shortcut-grid">{SHEET_KEYS.map(([k, d]) => <div key={k}><kbd>{k}</kbd><span>{d}</span></div>)}</div>
        </Modal>
      )}
    </div>
  );
}

const nf = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 4 });

function errorHelp(code: string) {
  return ({ '#DIV/0!': 'division by zero', '#VALUE!': 'wrong value type', '#REF!': 'invalid cell reference', '#NAME?': 'unknown function name', '#N/A': 'value not found', '#NUM!': 'invalid number', '#CIRC!': 'circular reference' } as Record<string, string>)[code] ?? 'error';
}

const SHEET_KEYS: [string, string][] = [
  ['Arrows', 'Move between cells'], ['Shift+Arrows', 'Extend selection'], ['Ctrl+Arrows', 'Jump to data edge'], ['Enter / F2', 'Edit cell'], ['Tab', 'Commit and move right'],
  ['Esc', 'Cancel editing'], ['Delete', 'Clear selection'], ['Ctrl+C / X / V', 'Copy, cut, paste'], ['Ctrl+Z / Y', 'Undo / redo'], ['Ctrl+B / I / U', 'Bold, italic, underline'],
  ['Ctrl+A', 'Select all data'], ['Ctrl+F', 'Find'], ['Ctrl+S', 'Save now'], ['Ctrl+P', 'Print / PDF'], ['Ctrl+K', 'Command palette'], ['Click while typing =', 'Insert cell reference'],
];

const FN_HELP: Record<string, string> = {
  SUM: 'Adds numbers', AVERAGE: 'Arithmetic mean', COUNT: 'Counts numbers', COUNTA: 'Counts non-empty cells', MAX: 'Largest value', MIN: 'Smallest value', IF: 'Returns one value if true, another if false',
  IFS: 'Checks multiple conditions', IFERROR: 'Fallback when a formula errors', SUMIF: 'Sum cells matching a condition', COUNTIF: 'Count cells matching a condition', AVERAGEIF: 'Average cells matching a condition',
  VLOOKUP: 'Vertical lookup in a table', HLOOKUP: 'Horizontal lookup', XLOOKUP: 'Modern lookup with fallback', INDEX: 'Value at a row/column in a range', MATCH: 'Position of a value in a range',
  ROUND: 'Round to digits', ROUNDUP: 'Round away from zero', ROUNDDOWN: 'Round toward zero', ABS: 'Absolute value', SQRT: 'Square root', POWER: 'Raise to a power', MOD: 'Remainder',
  CONCAT: 'Join text', TEXTJOIN: 'Join text with a delimiter', LEN: 'Length of text', UPPER: 'Uppercase', LOWER: 'Lowercase', PROPER: 'Capitalize words', TRIM: 'Remove extra spaces',
  LEFT: 'Leftmost characters', RIGHT: 'Rightmost characters', MID: 'Characters from the middle', SUBSTITUTE: 'Replace text', TODAY: "Today's date", NOW: 'Current date and time', DATE: 'Build a date',
  YEAR: 'Year of a date', MONTH: 'Month of a date', DAY: 'Day of a date', MEDIAN: 'Middle value', STDEV: 'Sample standard deviation', PMT: 'Loan payment', AND: 'All conditions true', OR: 'Any condition true',
  NOT: 'Reverse a condition', SUMPRODUCT: 'Sum of products', LARGE: 'k-th largest', SMALL: 'k-th smallest', RAND: 'Random number', RANDBETWEEN: 'Random integer in range', CHOOSE: 'Pick by index', SWITCH: 'Match a value to results',
};
