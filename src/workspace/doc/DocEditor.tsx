import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold, Italic, Underline, List, ListOrdered, Indent, Outdent, AlignLeft, AlignCenter, AlignRight, AlignJustify,
  Undo2, Redo2, Eraser, Link2, Image as ImageIcon, Table2, Minus, ListChecks,
  Search, Volume2, VolumeX, SpellCheck, Sparkles, Maximize2, Minimize2, Printer, Download,
  Highlighter, Baseline, Rows, PanelLeft, Loader2, FileText, Plus, X, ShieldCheck, CheckCircle2, Square,
} from 'lucide-react';
import type { PageSetup, TextDocument } from '../../types';
import { useCommands, useStore } from '../../app/store';
import { navigate } from '../../app/router';
import { sanitizeHTML, htmlToMarkdown, htmlToText, escapeHTML } from '../../lib/sanitize';
import { downloadFile, pickFile } from '../../lib/files';
import { FONT_CHOICES } from '../../lib/settings';
import { ToolButton, Popover, MenuBar, Modal, type MenuDef } from '../../components/ui';
import { newTextDocument } from '../../lib/documents';
import { applyColor, applyFontSize, buildTOC, changeCase, closest, exec, FONT_SIZES, imageFileToDataURL, insertHTML, restoreSelection, saveSelection, SYMBOLS, tableAction, tableHTML, findRanges } from './editorDom';
import FindReplace from './FindReplace';
import LensPanel from './LensPanel';
import { importToDocument } from '../importers';

const PAGE_PX = { a4: [794, 1123], letter: [816, 1056], legal: [816, 1344] } as const;
const MARGIN_PX = { narrow: 48, normal: 96, wide: 144 } as const;
const BLOCKS = [
  { tag: 'p', label: 'Normal' }, { tag: 'h1', label: 'Heading 1' }, { tag: 'h2', label: 'Heading 2' }, { tag: 'h3', label: 'Heading 3' },
  { tag: 'h4', label: 'Heading 4' }, { tag: 'blockquote', label: 'Quote' }, { tag: 'pre', label: 'Code' },
];
const COLORS = ['#1f1b16', '#5f5a53', '#9b958c', '#ffffff', '#c0392b', '#e8731a', '#d4a017', '#1e8e5a', '#1c7ed6', '#5b5bd6', '#a13fb5', '#d6336c'];
const HIGHLIGHTS = ['transparent', '#fff3a3', '#ffd8a8', '#c3fae8', '#d0ebff', '#e5dbff', '#ffdeeb', '#e9ecef'];

interface FormatState { bold: boolean; italic: boolean; underline: boolean; strike: boolean; sub: boolean; sup: boolean; ul: boolean; ol: boolean; align: string; block: string; font: string; inTable: boolean; }
const EMPTY_STATE: FormatState = { bold: false, italic: false, underline: false, strike: false, sub: false, sup: false, ul: false, ol: false, align: 'left', block: 'p', font: '', inTable: false };

export default function DocEditor({ doc }: { doc: TextDocument }) {
  const { saveDoc, toast, settings, setPaletteOpen } = useStore();
  const editorRef = useRef<HTMLDivElement>(null);
  const rangeRef = useRef<Range | null>(null);
  const saveTimer = useRef<number>();
  const dirtyRef = useRef(false);
  const docRef = useRef(doc);
  const [name, setName] = useState(doc.name);
  const [page, setPage] = useState<PageSetup>(doc.page!);
  const [documentFont, setDocumentFont] = useState(doc.fontFamily || settings.fontFamily);
  const documentFontRef = useRef(documentFont);
  documentFontRef.current = documentFont;
  const [modal, setModal] = useState<null | 'page' | 'count' | 'link' | 'symbols' | 'keys'>(null);
  const [fontPt, setFontPt] = useState(12);
  const [status, setStatus] = useState<'saved' | 'unsaved' | 'saving'>('saved');
  const [savedAt, setSavedAt] = useState(doc.updatedAt);
  const [fmt, setFmt] = useState<FormatState>(EMPTY_STATE);
  const [text, setText] = useState('');
  const [headings, setHeadings] = useState<{ level: number; text: string; el: HTMLElement }[]>([]);
  const [lens, setLens] = useState(settings.showLens && window.innerWidth > 1100);
  const [nav, setNav] = useState(false);
  const [find, setFind] = useState<null | 'find' | 'replace'>(null);
  const [findSeed, setFindSeed] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [focus, setFocus] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [spell, setSpell] = useState(settings.spellcheck);
  const [pages, setPages] = useState(1);
  const [selectedImg, setSelectedImg] = useState<HTMLImageElement | null>(null);
  const [linkDraft, setLinkDraft] = useState<string | null>(null);
  const [tableHover, setTableHover] = useState<[number, number]>([0, 0]);

  const basePageSize: [number, number] = page.size === 'custom'
    ? [Math.round((page.customWidthMm ?? 210) * 96 / 25.4), Math.round((page.customHeightMm ?? 297) * 96 / 25.4)]
    : [...PAGE_PX[page.size]];
  const [pageW, pageH] = page.orientation === 'landscape' ? [basePageSize[1], basePageSize[0]] : basePageSize;
  const margin = MARGIN_PX[page.margin];

  // Fit the page to narrow screens until the user chooses a zoom level.
  const canvasRef = useRef<HTMLDivElement>(null);
  const manualZoom = useRef(false);
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const fit = () => { if (manualZoom.current) return; const avail = el.clientWidth - 16; setZoom(avail < pageW + 32 ? Math.max(0.3, +(avail / pageW).toFixed(3)) : 1); };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [pageW]);
  const userZoom = (z: number | ((z: number) => number)) => { manualZoom.current = true; setZoom(z); };

  // Load content once per document; the editor is uncontrolled for smooth typing.
  useEffect(() => {
    const el = editorRef.current!;
    setDocumentFont(doc.fontFamily || settings.fontFamily);
    documentFontRef.current = doc.fontFamily || settings.fontFamily;
    el.innerHTML = sanitizeHTML(doc.content || '<p><br></p>');
    if (!el.innerHTML.trim()) el.innerHTML = '<p><br></p>';
    exec('defaultParagraphSeparator', 'p');
    refreshDerived();
    if (!doc.content || doc.content === '<p><br></p>') el.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.id]);

  const persist = useCallback(async () => {
    const el = editorRef.current;
    if (!el) return;
    window.clearTimeout(saveTimer.current);
    setStatus('saving');
    const next: TextDocument = { ...docRef.current, name: nameRef.current.trim() || 'Untitled document', content: sanitizeHTML(el.innerHTML), page: pageRef.current, fontFamily: documentFontRef.current, updatedAt: Date.now() };
    docRef.current = next;
    const ok = await saveDoc(next);
    if (ok) { dirtyRef.current = false; setStatus('saved'); setSavedAt(next.updatedAt); } else setStatus('unsaved');
    return ok;
  }, [saveDoc]);
  const nameRef = useRef(name); nameRef.current = name;
  const pageRef = useRef(page); pageRef.current = page;

  const derivedTimer = useRef<number>();
  function refreshDerived() {
    const el = editorRef.current;
    if (!el) return;
    setText(el.innerText);
    setHeadings(Array.from(el.querySelectorAll<HTMLElement>('h1,h2,h3,h4')).map(h => ({ level: Number(h.tagName[1]), text: h.textContent ?? '', el: h })));
    setPages(Math.max(1, Math.ceil((el.scrollHeight + margin * 2) / pageH)));
  }
  const markDirty = useCallback(() => {
    dirtyRef.current = true;
    setStatus('unsaved');
    window.clearTimeout(derivedTimer.current);
    derivedTimer.current = window.setTimeout(refreshDerived, 250);
    if (settings.autosave) { window.clearTimeout(saveTimer.current); saveTimer.current = window.setTimeout(() => void persist(), settings.autosaveDelay); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [persist, settings.autosave, settings.autosaveDelay, pageH, margin]);

  useEffect(() => { if (name !== doc.name || page !== doc.page) markDirty(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [name, page]);

  // Flush unsaved work when leaving the editor or the page.
  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => { if (dirtyRef.current) { void persist(); e.preventDefault(); } };
    window.addEventListener('beforeunload', onUnload);
    return () => { window.removeEventListener('beforeunload', onUnload); if (dirtyRef.current) void persist(); window.speechSynthesis?.cancel(); };
  }, [persist]);

  // Track selection to keep commands working after focus moves to the ribbon.
  useEffect(() => {
    let frame = 0;
    const onSel = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const el = editorRef.current;
        if (!el) return;
        const range = saveSelection(el);
        if (!range) return;
        rangeRef.current = range;
        const q = (c: string) => { try { return document.queryCommandState(c); } catch { return false; } };
        const block = (() => { try { return String(document.queryCommandValue('formatBlock') || 'p').toLowerCase().replace(/[<>]/g, ''); } catch { return 'p'; } })();
        let font = '';
        try { font = String(document.queryCommandValue('fontName') || '').replace(/["']/g, '').split(',')[0]; } catch { /* unsupported */ }
        setFmt({
          bold: q('bold'), italic: q('italic'), underline: q('underline'), strike: q('strikeThrough'), sub: q('subscript'), sup: q('superscript'),
          ul: q('insertUnorderedList'), ol: q('insertOrderedList'),
          align: q('justifyCenter') ? 'center' : q('justifyRight') ? 'right' : q('justifyFull') ? 'justify' : 'left',
          block: block === 'div' || block === '' ? 'p' : block, font, inTable: !!closest(el, 'td,th'),
        });
      });
    };
    document.addEventListener('selectionchange', onSel);
    return () => { document.removeEventListener('selectionchange', onSel); cancelAnimationFrame(frame); };
  }, []);

  /** Run an editing action against the last known selection. */
  const run = useCallback((fn: () => void | boolean) => {
    const el = editorRef.current;
    if (!el) return;
    restoreSelection(el, rangeRef.current);
    fn();
    rangeRef.current = saveSelection(el);
    markDirty();
  }, [markDirty]);
  const cmd = (c: string, v?: string) => () => run(() => exec(c, v));
  const insertShape = (kind: 'square' | 'circle' | 'triangle') => run(() => insertHTML(`<div class="doc-shape ${kind}" contenteditable="false"></div><p><br></p>`));
  const setNumberStyle = (kind: 'decimal' | 'upper-roman' | 'lower-roman') => run(() => {
    let list = closest<HTMLOListElement>(editorRef.current!, 'ol');
    if (!list) { exec('insertOrderedList'); list = closest<HTMLOListElement>(editorRef.current!, 'ol'); }
    if (list) list.style.listStyleType = kind;
  });

  async function insertImageFile(file?: File | null) {
    if (!file) return;
    if (!/^image\/(png|jpe?g|gif|webp|bmp)$/.test(file.type)) { toast('Please choose a PNG, JPG, GIF, WebP or BMP image.', 'error'); return; }
    try {
      const url = file.type === 'image/gif' && file.size < 2_000_000 ? await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(file); }) : await imageFileToDataURL(file);
      run(() => insertHTML(`<img src="${url}" alt="${escapeHTML(file.name)}" style="width: 60%">`));
    } catch { toast('This image could not be read.', 'error'); }
  }

  function applyLink() {
    const url = (linkDraft ?? '').trim();
    setLinkDraft(null);
    if (!url) return;
    const safe = /^(https?:|mailto:|tel:)/i.test(url) ? url : `https://${url}`;
    if (!/^(https?:\/\/[^\s<>"]+|mailto:[^\s<>"]+|tel:[+\d\s-]+)$/i.test(safe)) { toast('That link does not look valid.', 'error'); return; }
    run(() => {
      const sel = window.getSelection();
      if (sel && sel.toString()) exec('createLink', safe);
      else insertHTML(`<a href="${escapeHTML(safe)}">${escapeHTML(url)}</a>&nbsp;`);
    });
  }

  function speak() {
    const synth = window.speechSynthesis;
    if (!synth) { toast('Read aloud is not supported in this browser.', 'error'); return; }
    if (speaking) { synth.cancel(); setSpeaking(false); return; }
    const selected = window.getSelection()?.toString();
    const utterance = new SpeechSynthesisUtterance(selected || editorRef.current?.innerText || '');
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    synth.speak(utterance);
    setSpeaking(true);
  }

  function printDoc() {
    const editor = editorRef.current;
    if (!editor) return;
    const frame = document.createElement('iframe');
    frame.title = `Print ${name}`;
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;border:0;z-index:2147483647;background:#fff';
    document.body.appendChild(frame);
    const printDocument = frame.contentDocument;
    const printWindow = frame.contentWindow;
    if (!printDocument || !printWindow) { frame.remove(); toast('The print preview could not be prepared.', 'error'); return; }
    const marginMm = Math.round(margin / 96 * 25.4);
    const pageName = page.size === 'a4' ? 'A4' : page.size === 'letter' ? 'Letter' : 'Legal';
    const customW = page.customWidthMm ?? 210;
    const customH = page.customHeightMm ?? 297;
    const pageSpec = page.size === 'custom'
      ? `${page.orientation === 'landscape' ? customH : customW}mm ${page.orientation === 'landscape' ? customW : customH}mm`
      : `${pageName} ${page.orientation}`;
    const pageBorder = page.border === 'double' ? '3px double #685b4d' : page.border === 'single' ? '1px solid #81786d' : '0';
    const font = JSON.stringify(documentFont);
    const content = sanitizeHTML(editor.innerHTML);
    const html = [
      '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>', escapeHTML(name), '</title>',
      '<style>',
      '@font-face{font-family:"Lora";src:url("/fonts/Lora-Variable.ttf") format("truetype");font-weight:400 700}',
      '@font-face{font-family:"Open Sans";src:url("/fonts/OpenSans-Variable.ttf") format("truetype");font-weight:300 800}',
      '@page{size:', pageSpec, ';margin:0}',
      'html,body{margin:0;padding:0}body{font-family:', font, ';font-size:', String(settings.fontSize), 'px;line-height:', String(page.lineHeight ?? 1.6), ';color:#1f1b16}.doc-content{box-sizing:border-box;padding:', String(marginMm), 'mm;border:', pageBorder, ';-webkit-box-decoration-break:clone;box-decoration-break:clone}',
      '.doc-content{column-count:', String(page.columns), ';column-gap:32px;white-space:normal;overflow-wrap:anywhere}',
      '.doc-content p{margin:0 0 .55em}.doc-content h1{font-size:2em;line-height:1.2;margin:.6em 0 .3em}.doc-content h2{font-size:1.5em;line-height:1.25;margin:.7em 0 .3em}.doc-content h3{font-size:1.22em;margin:.7em 0 .25em}',
      '.doc-content ul,.doc-content ol{margin:0 0 .6em;padding-left:1.6em}.doc-content li{margin:.15em 0}.doc-content blockquote{margin:.8em 0;padding:.2em 0 .2em 1em;border-left:3px solid #e8731a;color:#5f5a53}',
      '.doc-shape{display:inline-block;vertical-align:middle;margin:10px;width:96px;height:96px;background:#e8731a;border:2px solid #c25a0b}.doc-shape.circle{border-radius:50%}.doc-shape.triangle{width:0;height:0;background:transparent;border:0;border-left:48px solid transparent;border-right:48px solid transparent;border-bottom:84px solid #e8731a}',
      '.doc-content pre{white-space:pre-wrap}.doc-content table{width:100%;border-collapse:collapse;table-layout:fixed}.doc-content td,.doc-content th{border:1px solid #cfc8bd;padding:6px 9px;vertical-align:top}.doc-content img{max-width:100%;height:auto}',
      '.doc-content hr.page-break{break-after:page;visibility:hidden;height:0;margin:0;border:0}',
      '</style></head><body><main class="doc-content">', content, '</main></body></html>'
    ].join('');
    printDocument.open();
    printDocument.write(html);
    printDocument.close();
    const cleanup = () => {
      printWindow.removeEventListener('afterprint', cleanup);
      window.removeEventListener('afterprint', cleanup);
      frame.remove();
    };
    printWindow.addEventListener('afterprint', cleanup, { once: true });
    window.addEventListener('afterprint', cleanup, { once: true });
    void printDocument.fonts.ready.then(
      () => { if (frame.isConnected) { printWindow.focus(); printWindow.print(); } },
      () => { if (frame.isConnected) { printWindow.focus(); printWindow.print(); } },
    );
  }

  async function exportAs(kind: 'docx' | 'html' | 'md' | 'txt' | 'pdf') {
    const el = editorRef.current!;
    const html = sanitizeHTML(el.innerHTML);
    const title = name.trim() || 'Untitled document';
    try {
      if (kind === 'pdf') { printDoc(); return; }
      if (kind === 'docx') { const { exportDocx } = await import('../../lib/docx'); downloadFile(await exportDocx(html, { landscape: page.orientation === 'landscape', size: page.size, widthMm: page.customWidthMm, heightMm: page.customHeightMm, border: page.border, fontFamily: documentFont, fontSize: settings.fontSize, lineHeight: page.lineHeight }), `${title}.docx`); }
      if (kind === 'html') downloadFile(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHTML(title)}</title><style>body{font-family:${documentFont},serif;max-width:${pageW - margin * 2}px;margin:48px auto;padding:0 24px;line-height:${page.lineHeight ?? 1.6};color:#1f1b16}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:6px 8px}img{max-width:100%}blockquote{border-left:3px solid #e8731a;margin:0;padding-left:16px;color:#555}hr.page-break{border:0;break-after:page}</style></head><body>${html}</body></html>`, `${title}.html`, 'text/html');
      if (kind === 'md') downloadFile(htmlToMarkdown(html), `${title}.md`, 'text/markdown');
      if (kind === 'txt') downloadFile(htmlToText(html), `${title}.txt`, 'text/plain');
      toast(`Exported ${title}.${kind}`);
    } catch { toast('Export failed. Please try again.', 'error'); }
  }

  async function openFile() {
    const file = await pickFile('.docx,.html,.htm,.md,.markdown,.txt,.pdf,.rtf');
    if (!file) return;
    try {
      const next = await importToDocument(file);
      if (await saveDoc(next)) { toast(`Opened ${file.name}`); navigate(`/app/${next.type === 'document' ? 'doc' : 'sheet'}/${next.id}`); }
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not open that file.', 'error'); }
  }

  async function duplicate() {
    await persist();
    const copy: TextDocument = { ...docRef.current, id: crypto.randomUUID(), name: `${name} (copy)`, createdAt: Date.now(), updatedAt: Date.now() };
    if (await saveDoc(copy)) { toast('Duplicate created'); navigate(`/app/doc/${copy.id}`); }
  }

  // Editor-wide shortcuts work wherever focus is inside the document view.
  const shortcutRef = useRef<(e: KeyboardEvent) => void>(() => undefined);
  shortcutRef.current = (e: KeyboardEvent) => {
    const mod = e.ctrlKey || e.metaKey;
    if (!mod || document.querySelector('.palette, .modal')) return;
    const k = e.key.toLowerCase();
    if (k === 's') { e.preventDefault(); void persist().then(ok => ok && toast('Saved')); }
    else if (k === 'p') { e.preventDefault(); printDoc(); }
    else if (k === 'f' && !e.shiftKey) { e.preventDefault(); setFind('find'); setFindSeed(v => v + 1); }
    else if (k === 'h') { e.preventDefault(); setFind('replace'); }
    else if (e.shiftKey && k === 'c') { e.preventDefault(); setModal('count'); }
    else if (k === '/') { e.preventDefault(); setModal('keys'); }
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => shortcutRef.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function onKeyDown(e: React.KeyboardEvent) {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.shiftKey && e.key.toLowerCase() === 'x') { e.preventDefault(); run(() => exec('strikeThrough')); }
    else if (mod && e.key === '\\') { e.preventDefault(); run(() => { exec('removeFormat'); exec('formatBlock', 'p'); }); }
    else if (e.key === 'Tab') {
      e.preventDefault();
      const el = editorRef.current!;
      if (closest(el, 'li')) exec(e.shiftKey ? 'outdent' : 'indent');
      else if (closest(el, 'td,th')) {
        const cell = closest<HTMLTableCellElement>(el, 'td,th')!;
        const cells = Array.from(cell.closest('table')!.querySelectorAll('td,th'));
        const next = cells[cells.indexOf(cell) + (e.shiftKey ? -1 : 1)];
        if (next) { const r = document.createRange(); r.selectNodeContents(next); r.collapse(false); const s = window.getSelection()!; s.removeAllRanges(); s.addRange(r); }
      } else if (!e.shiftKey) exec('insertHTML', '&emsp;');
      markDirty();
    }
  }

  function onPaste(e: React.ClipboardEvent) {
    const files = Array.from(e.clipboardData.files).filter(f => f.type.startsWith('image/'));
    if (files.length) { e.preventDefault(); files.forEach(f => void insertImageFile(f)); return; }
    const html = e.clipboardData.getData('text/html');
    e.preventDefault();
    if (html) exec('insertHTML', sanitizeHTML(html.replace(/<!--\[if[\s\S]*?endif\]-->/g, '')));
    else exec('insertText', e.clipboardData.getData('text/plain'));
    markDirty();
  }

  function onDrop(e: React.DragEvent) {
    const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/'));
    if (!files.length) return;
    e.preventDefault();
    const pos = (document as Document & { caretRangeFromPoint?: (x: number, y: number) => Range | null }).caretRangeFromPoint?.(e.clientX, e.clientY);
    if (pos) rangeRef.current = pos;
    files.forEach(f => void insertImageFile(f));
  }

  function onClick(e: React.MouseEvent) {
    const target = e.target as HTMLElement;
    setSelectedImg(target.tagName === 'IMG' ? target as HTMLImageElement : null);
    const anchor = target.closest('a');
    if (anchor) {
      e.preventDefault();
      const href = anchor.getAttribute('href') ?? '';
      if (href.startsWith('#')) editorRef.current?.querySelector(`[id="${CSS.escape(href.slice(1))}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      else if (e.ctrlKey || e.metaKey) window.open(href, '_blank', 'noopener,noreferrer');
    }
    if (target instanceof HTMLInputElement && target.type === 'checkbox') {
      if (target.checked) target.setAttribute('checked', ''); else target.removeAttribute('checked');
      markDirty();
    }
  }

  const insertTOC = () => { const el = editorRef.current!; const toc = buildTOC(el); if (!toc) { toast('Add some headings first (Home → Styles).', 'info'); return; } el.querySelector('nav.toc')?.remove(); const first = el.firstChild; const holder = document.createElement('div'); holder.innerHTML = sanitizeHTML(toc); const frag = document.createDocumentFragment(); while (holder.firstChild) frag.appendChild(holder.firstChild); el.insertBefore(frag, first); markDirty(); toast('Table of contents inserted'); };
  const cleanSpacing = () => {
    const el = editorRef.current!;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) { const t = walker.currentNode as Text; t.data = t.data.replace(/ {2,}/g, ' ').replace(/\s+([,.;:!?])/g, '$1'); }
    let removed = 0;
    el.querySelectorAll('p').forEach(p => { if (!p.textContent?.trim() && !p.querySelector('img,br,input') && p !== el.lastElementChild) { p.remove(); removed++; } });
    const empties = Array.from(el.querySelectorAll('p')).filter(p => !p.textContent?.trim() && !p.querySelector('img,input'));
    empties.forEach((p, i) => { const prev = p.previousElementSibling; if (prev && empties.includes(prev as HTMLParagraphElement) && i > 0) { p.remove(); removed++; } });
    markDirty(); toast(`Spacing cleaned${removed ? ` · ${removed} empty line${removed === 1 ? '' : 's'} removed` : ''}`);
  };
  const insertSummary = (s: string[]) => {
    const el = editorRef.current!;
    const box = document.createElement('div');
    box.innerHTML = sanitizeHTML(`<blockquote><p><strong>Summary</strong></p><p>${s.map(escapeHTML).join(' ')}</p></blockquote>`);
    el.insertBefore(box.firstChild!, el.firstChild);
    markDirty(); toast('Summary inserted at the top');
  };
  const findText = (q: string) => {
    const el = editorRef.current!;
    const r = findRanges(el, q, false, false)[0];
    if (!r) return;
    el.focus();
    const sel = window.getSelection()!; sel.removeAllRanges(); sel.addRange(r);
    r.startContainer.parentElement?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  useCommands('doc-editor', useMemo(() => [
    { id: 'doc-save', label: 'Save document', group: 'Document', hint: 'Ctrl+S', run: () => void persist().then(ok => ok && toast('Saved')) },
    { id: 'doc-docx', label: 'Export as Word (.docx)', group: 'Document', run: () => void exportAs('docx') },
    { id: 'doc-pdf', label: 'Export as PDF / Print', group: 'Document', hint: 'Ctrl+P', run: () => void exportAs('pdf') },
    { id: 'doc-md', label: 'Export as Markdown', group: 'Document', run: () => void exportAs('md') },
    { id: 'doc-html', label: 'Export as HTML', group: 'Document', run: () => void exportAs('html') },
    { id: 'doc-find', label: 'Find and replace', group: 'Document', hint: 'Ctrl+F', run: () => setFind('replace') },
    { id: 'doc-lens', label: 'Toggle Samosa Lens', group: 'Document', keywords: 'insights analysis readability summary', run: () => setLens(v => !v) },
    { id: 'doc-focus', label: 'Toggle focus mode', group: 'Document', keywords: 'zen distraction free', run: () => setFocus(v => !v) },
    { id: 'doc-toc', label: 'Insert table of contents', group: 'Document', run: insertTOC },
    { id: 'doc-table', label: 'Insert 3×3 table', group: 'Document', run: () => run(() => insertHTML(tableHTML(3, 3))) },
    { id: 'doc-read', label: 'Read document aloud', group: 'Document', run: speak },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [persist]));

  const statusLabel = status === 'saving' ? 'Saving…' : status === 'unsaved' ? (settings.autosave ? 'Saving soon…' : 'Unsaved changes') : `Saved to this device · ${new Date(savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  const save = () => void persist().then(ok => ok && toast('Saved'));
  const setBlock = (tag: string) => run(() => exec('formatBlock', tag));
  const sizeStep = (delta: number) => { const next = Math.max(6, Math.min(96, fontPt + delta)); setFontPt(next); run(() => applyFontSize(editorRef.current!, String(next))); };

  const menus: MenuDef[] = [
    { label: 'File', items: [
      { label: 'New document', onClick: () => void (async () => { const d = newTextDocument(); if (await saveDoc(d)) navigate(`/app/doc/${d.id}`); })() },
      { label: 'Open file…', onClick: () => void openFile() },
      { label: 'Make a copy', onClick: () => void duplicate() },
      'sep',
      { label: 'Download Word (.docx)', onClick: () => void exportAs('docx') },
      { label: 'Download PDF (.pdf)', onClick: () => void exportAs('pdf') },
      { label: 'Download Web page (.html)', onClick: () => void exportAs('html') },
      { label: 'Download Markdown (.md)', onClick: () => void exportAs('md') },
      { label: 'Download Plain text (.txt)', onClick: () => void exportAs('txt') },
      'sep',
      { label: 'Page setup…', onClick: () => setModal('page') },
      { label: 'Print', shortcut: 'Ctrl+P', onClick: printDoc },
      'sep',
      { label: 'Back to all files', onClick: () => navigate('/app') },
    ] },
    { label: 'Edit', items: [
      { label: 'Undo', shortcut: 'Ctrl+Z', onClick: cmd('undo') },
      { label: 'Redo', shortcut: 'Ctrl+Y', onClick: cmd('redo') },
      'sep',
      { label: 'Cut', shortcut: 'Ctrl+X', onClick: cmd('cut') },
      { label: 'Copy', shortcut: 'Ctrl+C', onClick: cmd('copy') },
      { label: 'Paste: use Ctrl+V', shortcut: 'Ctrl+V', onClick: () => toast('For your security, browsers only allow pasting with Ctrl+V / ⌘V.', 'info') },
      { label: 'Select all', shortcut: 'Ctrl+A', onClick: cmd('selectAll') },
      'sep',
      { label: 'Find and replace', shortcut: 'Ctrl+H', onClick: () => setFind('replace') },
    ] },
    { label: 'View', items: [
      { label: 'Show outline', checked: nav, onClick: () => setNav(v => !v) },
      { label: 'Samosa Lens', checked: lens, onClick: () => setLens(v => !v) },
      { label: 'Focus mode', checked: focus, onClick: () => setFocus(v => !v) },
      'sep',
      { label: 'Zoom in', onClick: () => userZoom(z => Math.min(2, +(z + 0.1).toFixed(2))) },
      { label: 'Zoom out', onClick: () => userZoom(z => Math.max(0.5, +(z - 0.1).toFixed(2))) },
      { label: 'Reset zoom (100%)', onClick: () => userZoom(1) },
      { label: 'Full screen', onClick: () => void document.documentElement.requestFullscreen?.().catch(() => toast('Full screen is not available here.', 'info')) },
    ] },
    { label: 'Insert', items: [
      { label: 'Image…', onClick: () => void pickFile('image/*').then(insertImageFile) },
      { label: 'Table (3 × 3)', onClick: () => run(() => insertHTML(tableHTML(3, 3))) },
      { label: 'Link…', shortcut: 'Ctrl+K', onClick: () => setModal('link') },
      { label: 'Checklist', onClick: () => run(() => insertHTML('<ul class="checklist"><li><input type="checkbox"> To do</li></ul><p><br></p>')) },
      'sep',
      { label: 'Horizontal line', onClick: cmd('insertHorizontalRule') },
      { label: 'Page break', onClick: () => run(() => insertHTML('<hr class="page-break"><p><br></p>')) },
      { label: 'Date and time', onClick: () => run(() => exec('insertText', new Date().toLocaleString())) },
      { label: 'Special characters…', onClick: () => setModal('symbols') },
      'sep',
      { label: 'Table of contents', onClick: insertTOC },
    ] },
    { label: 'Format', items: [
      { label: 'Bold', shortcut: 'Ctrl+B', checked: fmt.bold, onClick: cmd('bold') },
      { label: 'Italic', shortcut: 'Ctrl+I', checked: fmt.italic, onClick: cmd('italic') },
      { label: 'Underline', shortcut: 'Ctrl+U', checked: fmt.underline, onClick: cmd('underline') },
      { label: 'Strikethrough', shortcut: 'Ctrl+Shift+X', checked: fmt.strike, onClick: cmd('strikeThrough') },
      { label: 'Superscript', checked: fmt.sup, onClick: cmd('superscript') },
      { label: 'Subscript', checked: fmt.sub, onClick: cmd('subscript') },
      'sep',
      { label: 'UPPERCASE', onClick: () => run(() => changeCase('upper')) },
      { label: 'lowercase', onClick: () => run(() => changeCase('lower')) },
      { label: 'Title Case', onClick: () => run(() => changeCase('title')) },
      'sep',
      { label: 'Two columns', checked: page.columns === 2, onClick: () => setPage(p => ({ ...p, columns: p.columns === 2 ? 1 : 2 })) },
      ...(fmt.inTable ? [
        'sep' as const,
        { label: 'Table: insert row above', onClick: () => run(() => tableAction(editorRef.current!, 'row-above')) },
        { label: 'Table: insert row below', onClick: () => run(() => tableAction(editorRef.current!, 'row-below')) },
        { label: 'Table: insert column left', onClick: () => run(() => tableAction(editorRef.current!, 'col-left')) },
        { label: 'Table: insert column right', onClick: () => run(() => tableAction(editorRef.current!, 'col-right')) },
        { label: 'Table: delete row', onClick: () => run(() => tableAction(editorRef.current!, 'del-row')) },
        { label: 'Table: delete column', onClick: () => run(() => tableAction(editorRef.current!, 'del-col')) },
        { label: 'Table: delete table', onClick: () => run(() => tableAction(editorRef.current!, 'del-table')) },
      ] : []),
      'sep',
      { label: 'Clear formatting', shortcut: 'Ctrl+\\', onClick: () => run(() => { exec('removeFormat'); exec('unlink'); }) },
    ] },
    { label: 'Tools', items: [
      { label: 'Word count', shortcut: 'Ctrl+Shift+C', onClick: () => setModal('count') },
      { label: 'Spelling check', checked: spell, onClick: () => setSpell(v => !v) },
      { label: speaking ? 'Stop reading aloud' : 'Read aloud', onClick: speak },
      'sep',
      { label: 'Samosa Lens insights', onClick: () => setLens(true) },
      { label: 'Generate table of contents', onClick: insertTOC },
      { label: 'Clean up spacing', onClick: cleanSpacing },
      'sep',
      { label: 'Preferences…', onClick: () => navigate('/app/settings') },
    ] },
    { label: 'Help', items: [
      { label: 'Keyboard shortcuts', shortcut: 'Ctrl+/', onClick: () => setModal('keys') },
      { label: 'Command palette', shortcut: 'Ctrl+K', onClick: () => setPaletteOpen(true) },
      { label: 'User manual', onClick: () => navigate('/guide') },
      { label: 'FAQ', onClick: () => navigate('/faq') },
    ] },
  ];

  const sep = <span className="tsep" aria-hidden="true" />;
  const stats = { words: text.match(/[\p{L}\p{N}'’-]+/gu)?.length ?? 0, chars: text.length, noSpace: text.replace(/\s/g, '').length };

  return (
    <div className={`editor-shell doc-shell ${focus ? 'focus-mode' : ''}`}>
      <header className="docs-header">
        <button className="docs-home" onClick={() => navigate('/app')} title="All files" aria-label="All files"><span className="file-icon doc"><FileText size={18} /></span></button>
        <div className="docs-titlebox">
          <div className="docs-title-row">
            <input className="title-input" value={name} onChange={e => setName(e.target.value)} aria-label="Document name" spellCheck={false} />
            <span className={`save-pill ${status}`} title={statusLabel}>{status === 'saving' ? <Loader2 size={14} className="spin" /> : status === 'saved' ? <CheckCircle2 size={15} /> : <span className="dot" />}<span className="save-text">{statusLabel}</span></span>
          </div>
          <MenuBar menus={menus} />
        </div>
        <div className="docs-actions">
          <button className={`icon-btn lens-toggle ${lens ? 'on' : ''}`} onClick={() => setLens(v => !v)} title="Samosa Lens" aria-label="Toggle Samosa Lens"><Sparkles size={18} /></button>
          <button className="btn btn-pill" onClick={() => void exportAs('docx')}><Download size={16} /> Download</button>
        </div>
      </header>

      <div className="docs-toolbar" role="toolbar" aria-label="Formatting">
        <ToolButton icon={<Search size={16} />} label="Find and replace" shortcut="Ctrl+F" onClick={() => { setFind('find'); setFindSeed(v => v + 1); }} />
        <ToolButton icon={<Undo2 size={16} />} label="Undo" shortcut="Ctrl+Z" onClick={cmd('undo')} />
        <ToolButton icon={<Redo2 size={16} />} label="Redo" shortcut="Ctrl+Y" onClick={cmd('redo')} />
        <ToolButton icon={<Printer size={16} />} label="Print" shortcut="Ctrl+P" onClick={printDoc} />
        <ToolButton icon={<SpellCheck size={16} />} label="Spelling check" active={spell} onClick={() => setSpell(v => !v)} />
        <select className="tsel" aria-label="Zoom" value={Math.round(zoom * 100)} onChange={e => userZoom(Number(e.target.value) / 100)}>{[...new Set([50, 75, 90, 100, 125, 150, 200, Math.round(zoom * 100)])].sort((a, b) => a - b).map(z => <option key={z} value={z}>{z}%</option>)}</select>
        {sep}
        <select className="tsel tsel-style" aria-label="Paragraph style" value={BLOCKS.some(b => b.tag === fmt.block) ? fmt.block : 'p'} onChange={e => setBlock(e.target.value)}>{BLOCKS.map(b => <option key={b.tag} value={b.tag}>{b.label === 'Normal' ? 'Normal text' : b.label}</option>)}</select>
        {sep}
        <select className="tsel tsel-font" aria-label="Font" value={FONT_CHOICES.includes(fmt.font) ? fmt.font : ''} onChange={e => { const value = e.target.value; run(() => exec('fontName', value)); }}>
          <option value="" disabled>{documentFont}</option>{FONT_CHOICES.map(f => <option key={f} value={f}>{f === 'system-ui' ? 'System' : f}</option>)}
        </select>
        {sep}
        <div className="size-ctl">
          <button type="button" className="tb" onMouseDown={e => e.preventDefault()} onClick={() => sizeStep(-1)} aria-label="Decrease font size" title="Decrease font size"><Minus size={14} /></button>
          <input aria-label="Font size" value={fontPt} onChange={e => setFontPt(Number(e.target.value.replace(/\D/g, '')) || 0)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); sizeStep(0); } }} />
          <button type="button" className="tb" onMouseDown={e => e.preventDefault()} onClick={() => sizeStep(1)} aria-label="Increase font size" title="Increase font size"><Plus size={14} /></button>
        </div>
        {sep}
        <ToolButton icon={<Bold size={16} />} label="Bold" shortcut="Ctrl+B" active={fmt.bold} onClick={cmd('bold')} />
        <ToolButton icon={<Italic size={16} />} label="Italic" shortcut="Ctrl+I" active={fmt.italic} onClick={cmd('italic')} />
        <ToolButton icon={<Underline size={16} />} label="Underline" shortcut="Ctrl+U" active={fmt.underline} onClick={cmd('underline')} />
        <Popover label="Text color" icon={<Baseline size={16} />} trigger={<></>}>{close => <div className="swatches">{COLORS.map(c => <button key={c} style={{ background: c }} aria-label={`Color ${c}`} title={c} onClick={() => { run(() => applyColor('foreColor', c)); close(); }} />)}<label className="custom-color" title="Choose any text color"><input type="color" aria-label="Choose any text color" onChange={e => { const color = e.target.value; run(() => applyColor('foreColor', color)); close(); }} /></label></div>}</Popover>
        <Popover label="Highlight color" icon={<Highlighter size={16} />} trigger={<></>}>{close => <div className="swatches">{HIGHLIGHTS.map(c => <button key={c} className={c === 'transparent' ? 'none' : ''} style={{ background: c }} aria-label={c === 'transparent' ? 'No highlight' : `Highlight ${c}`} onClick={() => { run(() => applyColor('hiliteColor', c)); close(); }} />)}</div>}</Popover>
        {sep}
        <ToolButton icon={<Link2 size={16} />} label="Insert link" shortcut="Ctrl+K" onClick={() => setModal('link')} />
        <ToolButton icon={<ImageIcon size={16} />} label="Insert image" onClick={() => void pickFile('image/*').then(insertImageFile)} />
        <Popover label="Insert shape" icon={<Square size={16} />} trigger={<></>}>{close => <div className="menu"><button onMouseDown={e => e.preventDefault()} onClick={() => { insertShape('square'); close(); }}>□ Square</button><button onMouseDown={e => e.preventDefault()} onClick={() => { insertShape('circle'); close(); }}>○ Circle</button><button onMouseDown={e => e.preventDefault()} onClick={() => { insertShape('triangle'); close(); }}>△ Triangle</button></div>}</Popover>
        <Popover label="Insert table" icon={<Table2 size={16} />} trigger={<></>}>{close => (
          <div className="table-picker" onMouseLeave={() => setTableHover([0, 0])}>
            <div className="tp-grid">{Array.from({ length: 64 }, (_, i) => { const r = Math.floor(i / 8) + 1; const c = (i % 8) + 1; return <button key={i} className={r <= tableHover[0] && c <= tableHover[1] ? 'on' : ''} onMouseEnter={() => setTableHover([r, c])} onClick={() => { run(() => insertHTML(tableHTML(r, c))); close(); }} aria-label={`${r} by ${c} table`} />; })}</div>
            <p>{tableHover[0] ? `${tableHover[0]} × ${tableHover[1]}` : 'Insert table'}</p>
          </div>
        )}</Popover>
        {sep}
        <Popover label="Align" icon={fmt.align === 'center' ? <AlignCenter size={16} /> : fmt.align === 'right' ? <AlignRight size={16} /> : fmt.align === 'justify' ? <AlignJustify size={16} /> : <AlignLeft size={16} />} trigger={<></>}>{close => (
          <div className="icon-row">
            <ToolButton icon={<AlignLeft size={16} />} label="Left align" active={fmt.align === 'left'} onClick={() => { cmd('justifyLeft')(); close(); }} />
            <ToolButton icon={<AlignCenter size={16} />} label="Center align" active={fmt.align === 'center'} onClick={() => { cmd('justifyCenter')(); close(); }} />
            <ToolButton icon={<AlignRight size={16} />} label="Right align" active={fmt.align === 'right'} onClick={() => { cmd('justifyRight')(); close(); }} />
            <ToolButton icon={<AlignJustify size={16} />} label="Justify" active={fmt.align === 'justify'} onClick={() => { cmd('justifyFull')(); close(); }} />
          </div>
        )}</Popover>
        <Popover label="Line spacing" icon={<Rows size={16} />} trigger={<></>}>{close => <div className="menu">{[1, 1.15, 1.5, 2].map(v => <button key={v} onClick={() => { setPage(p => ({ ...p, lineHeight: v * 1.35 })); close(); }}>{v === 1 ? 'Single' : v === 2 ? 'Double' : v}</button>)}</div>}</Popover>
        <ToolButton icon={<ListChecks size={16} />} label="Checklist" onClick={() => run(() => insertHTML('<ul class="checklist"><li><input type="checkbox"> To do</li></ul><p><br></p>'))} />
        <ToolButton icon={<List size={16} />} label="Bulleted list" active={fmt.ul} onClick={cmd('insertUnorderedList')} />
        <Popover label="Numbering style" icon={<ListOrdered size={16} />} trigger={<></>}>{close => <div className="menu">{([['decimal', '1, 2, 3'], ['upper-roman', 'I, II, III'], ['lower-roman', 'i, ii, iii']] as const).map(([kind, label]) => <button key={kind} onClick={() => { setNumberStyle(kind); close(); }}>{label}</button>)}</div>}</Popover>
        
        <ToolButton icon={<Outdent size={16} />} label="Decrease indent" shortcut="Shift+Tab" onClick={cmd('outdent')} />
        <ToolButton icon={<Indent size={16} />} label="Increase indent" shortcut="Tab" onClick={cmd('indent')} />
        <ToolButton icon={<Eraser size={16} />} label="Clear formatting" shortcut="Ctrl+\" onClick={() => run(() => { exec('removeFormat'); exec('unlink'); })} />
        <span className="grow" />
        <ToolButton icon={speaking ? <VolumeX size={16} /> : <Volume2 size={16} />} label={speaking ? 'Stop reading' : 'Read aloud'} active={speaking} onClick={speak} />
        <ToolButton icon={<PanelLeft size={16} />} label="Show outline" active={nav} onClick={() => setNav(v => !v)} />
        <ToolButton icon={focus ? <Minimize2 size={16} /> : <Maximize2 size={16} />} label="Focus mode" active={focus} onClick={() => setFocus(v => !v)} />
      </div>

      {find && <FindReplace key={findSeed} root={editorRef.current} onClose={() => setFind(null)} onChange={markDirty} replaceMode={find === 'replace'} version={text.length} />}
      <div className="editor-body">
        {nav && (
          <aside className="nav-pane" aria-label="Document outline">
            <div className="nav-head"><h4>Outline</h4><button className="icon-btn" onClick={() => setNav(false)} aria-label="Close outline"><X size={15} /></button></div>
            {headings.length ? headings.map((h, i) => <button key={i} className={`lvl-${h.level}`} style={{ paddingLeft: 10 + (h.level - 1) * 12 }} onClick={() => h.el.scrollIntoView({ behavior: 'smooth', block: 'center' })}>{h.text || 'Untitled'}</button>) : <p className="muted-sm">Headings you add to the document will appear here.</p>}
          </aside>
        )}
        <div className="canvas" ref={canvasRef} onMouseDown={e => { if (e.target === e.currentTarget) editorRef.current?.focus(); }}>
          <div className="page-wrap" style={{ zoom }}>
            <div className={`page print-area ${page.border && page.border !== 'none' ? `page-border-${page.border}` : ''}`} style={{ width: pageW, minHeight: pageH, padding: margin, ['--page-h' as string]: `${pageH}px`, fontFamily: documentFont, fontSize: settings.fontSize, lineHeight: page.lineHeight ?? 1.6 }}>
              <div ref={editorRef} className="doc-content" contentEditable suppressContentEditableWarning spellCheck={spell} role="textbox" aria-multiline="true" aria-label="Document body"
                data-placeholder="Start typing, or paste content here…" style={{ columnCount: page.columns, columnGap: 32 }}
                onInput={markDirty} onKeyDown={onKeyDown} onPaste={onPaste} onDrop={onDrop} onClick={onClick} />
            </div>
            {selectedImg && editorRef.current?.contains(selectedImg) && (
              <div className="img-tools" role="toolbar" aria-label="Image options">
                {[25, 50, 75, 100].map(w => <button key={w} onClick={() => { selectedImg.style.width = `${w}%`; markDirty(); }}>{w}%</button>)}
                <button onClick={() => { selectedImg.style.float = selectedImg.style.float === 'left' ? 'none' : 'left'; selectedImg.style.margin = selectedImg.style.float === 'left' ? '0 16px 8px 0' : ''; markDirty(); }}>Wrap text</button>
                <button onClick={() => { selectedImg.remove(); setSelectedImg(null); markDirty(); }}>Remove</button>
              </div>
            )}
          </div>
        </div>
        {lens && <LensPanel text={text} headings={headings} onFind={findText} onInsertSummary={insertSummary} onTOC={insertTOC} onCleanSpacing={cleanSpacing} onClose={() => setLens(false)} />}
      </div>
      <footer className="status-bar">
        <span>{pages} page{pages === 1 ? '' : 's'}</span>
        <button className="status-btn" onClick={() => setModal('count')}>{stats.words.toLocaleString()} words</button>
        <span className="grow" />
        <span className="status-private"><ShieldCheck size={13} /> Private · stored only on this device</span>
        <input type="range" min={30} max={200} step={10} value={Math.round(zoom * 100)} onChange={e => userZoom(Number(e.target.value) / 100)} aria-label="Zoom" />
        <span className="zoom-val">{Math.round(zoom * 100)}%</span>
      </footer>

      {modal === 'page' && (
        <Modal title="Page setup" onClose={() => setModal(null)}>
          <div className="form-grid">
            <label>Paper size<select value={page.size} onChange={e => setPage(p => ({ ...p, size: e.target.value as PageSetup['size'] }))}><option value="a4">A4 (21 × 29.7 cm)</option><option value="letter">Letter (8.5 × 11 in)</option><option value="legal">Legal (8.5 × 14 in)</option><option value="custom">Custom layout</option></select></label>
            <label>Orientation<select value={page.orientation} onChange={e => setPage(p => ({ ...p, orientation: e.target.value as PageSetup['orientation'] }))}><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></label>
            {page.size === 'custom' && <><label>Width (mm)<input type="number" min={50} max={1000} value={page.customWidthMm ?? 210} onChange={e => setPage(p => ({ ...p, customWidthMm: Math.min(1000, Math.max(50, Number(e.target.value) || 50)) }))} /></label><label>Height (mm)<input type="number" min={50} max={1000} value={page.customHeightMm ?? 297} onChange={e => setPage(p => ({ ...p, customHeightMm: Math.min(1000, Math.max(50, Number(e.target.value) || 50)) }))} /></label></>}
            <label>Margins<select value={page.margin} onChange={e => setPage(p => ({ ...p, margin: e.target.value as PageSetup['margin'] }))}><option value="narrow">Narrow (0.5 in)</option><option value="normal">Normal (1 in)</option><option value="wide">Wide (1.5 in)</option></select></label>
                        <label>Page border<select value={page.border ?? 'none'} onChange={e => setPage(p => ({ ...p, border: e.target.value as PageSetup['border'] }))}><option value="none">None</option><option value="single">Single line</option><option value="double">Double line</option></select></label>
            <label>Columns<select value={page.columns} onChange={e => setPage(p => ({ ...p, columns: Number(e.target.value) as 1 | 2 | 3 }))}><option value={1}>One</option><option value={2}>Two</option><option value={3}>Three</option></select></label>
          </div>
          <div className="modal-actions"><button className="btn btn-accent" onClick={() => setModal(null)}>Done</button></div>
        </Modal>
      )}
      {modal === 'count' && (
        <Modal title="Word count" onClose={() => setModal(null)}>
          <table className="kv"><tbody>
            <tr><td>Pages</td><td>{pages}</td></tr><tr><td>Words</td><td>{stats.words.toLocaleString()}</td></tr>
            <tr><td>Characters</td><td>{stats.chars.toLocaleString()}</td></tr><tr><td>Characters excluding spaces</td><td>{stats.noSpace.toLocaleString()}</td></tr>
          </tbody></table>
        </Modal>
      )}
      {modal === 'link' && (
        <Modal title="Insert link" onClose={() => setModal(null)}>
          <form onSubmit={e => { e.preventDefault(); applyLink(); setModal(null); }}>
            <label className="field">Link address<input autoFocus placeholder="https://example.com" value={linkDraft ?? ''} onChange={e => setLinkDraft(e.target.value)} /></label>
            <p className="muted-sm">Select text first to turn it into a link. Only web, email and phone links are allowed.</p>
            <div className="modal-actions"><button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-accent" type="submit">Apply</button></div>
          </form>
        </Modal>
      )}
      {modal === 'symbols' && (
        <Modal title="Special characters" onClose={() => setModal(null)}>
          <div className="symbols">{SYMBOLS.map(ch => <button key={ch} onClick={() => { run(() => exec('insertText', ch)); setModal(null); }}>{ch}</button>)}</div>
        </Modal>
      )}
      {modal === 'keys' && (
        <Modal title="Keyboard shortcuts" onClose={() => setModal(null)} wide>
          <div className="shortcut-grid">{SHORTCUTS.map(([k, d]) => <div key={k}><kbd>{k}</kbd><span>{d}</span></div>)}</div>
        </Modal>
      )}
    </div>
  );
}

const SHORTCUTS: [string, string][] = [
  ['Ctrl+S', 'Save now'], ['Ctrl+P', 'Print / PDF'], ['Ctrl+Z', 'Undo'], ['Ctrl+Y', 'Redo'], ['Ctrl+B', 'Bold'], ['Ctrl+I', 'Italic'], ['Ctrl+U', 'Underline'],
  ['Ctrl+Shift+X', 'Strikethrough'], ['Ctrl+F', 'Find'], ['Ctrl+H', 'Find and replace'], ['Ctrl+K', 'Command palette'], ['Ctrl+\\', 'Clear formatting'],
  ['Ctrl+Shift+C', 'Word count'], ['Ctrl+/', 'Shortcut list'], ['Tab', 'Indent list / next table cell'], ['Shift+Tab', 'Outdent / previous cell'],
];
