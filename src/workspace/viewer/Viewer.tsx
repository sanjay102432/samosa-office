import { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, FileUp, Maximize2, Minus, Plus, RotateCw, Download, Pencil, X, FileText, FileSpreadsheet, Image as ImageIcon, FileVideo, FileAudio, FileCode2, File as FileIcon, ShieldCheck, Info } from 'lucide-react';
import { useStore } from '../../app/store';
import { navigate } from '../../app/router';
import { downloadFile, extensionOf, formatBytes, MAX_IMPORT_BYTES, parseCSV } from '../../lib/files';
import { markdownToHTML, sanitizeHTML } from '../../lib/sanitize';
import { analyzeText, formatMinutes } from '../../lib/lens';
import { importToDocument, DOC_EXT, SHEET_EXT } from '../importers';
import type { SpreadsheetSheet } from '../../types';
import { cellKey, colName } from '../../lib/formula';

type Kind = 'pdf' | 'image' | 'video' | 'audio' | 'html' | 'table' | 'text' | 'unknown';
interface Item { id: string; file: File; url: string; kind: Kind; html?: string; text?: string; tables?: { name: string; rows: string[][] }[]; error?: string; }

const CODE_EXT = ['js', 'ts', 'tsx', 'jsx', 'css', 'json', 'xml', 'yml', 'yaml', 'py', 'java', 'c', 'cpp', 'h', 'cs', 'go', 'rs', 'rb', 'php', 'sh', 'sql', 'txt', 'log', 'ini', 'toml', 'env.example', 'svg'];

function kindOf(file: File): Kind {
  const ext = extensionOf(file.name);
  if (ext === 'pdf' || file.type === 'application/pdf') return 'pdf';
  if (/^image\/(png|jpe?g|gif|webp|bmp|avif)$/.test(file.type)) return 'image';
  if (file.type.startsWith('video/')) return 'video';
  if (file.type.startsWith('audio/')) return 'audio';
  if (['docx', 'html', 'htm', 'md', 'markdown'].includes(ext)) return 'html';
  if (SHEET_EXT.includes(ext)) return 'table';
  if (CODE_EXT.includes(ext) || file.type.startsWith('text/') || ext === 'rtf') return 'text';
  return 'unknown';
}

const FRAME_CSS = `body{font-family:Georgia,'Times New Roman',serif;color:#1f1b16;max-width:760px;margin:40px auto;padding:0 32px 64px;line-height:1.65;font-size:16px;background:#fff}h1,h2,h3{font-family:system-ui,sans-serif;line-height:1.25}table{border-collapse:collapse;width:100%;margin:16px 0}td,th{border:1px solid #d8d2ca;padding:6px 10px;text-align:left}img{max-width:100%;height:auto}blockquote{border-left:3px solid #e8731a;margin:16px 0;padding:4px 16px;color:#5f5a53}pre{background:#f6f3ef;padding:12px;border-radius:8px;overflow:auto}a{color:#c25a0b}hr.page-break{border:0;border-top:1px dashed #ccc;margin:32px 0}`;

function iconFor(kind: Kind) {
  return { pdf: <FileText size={16} />, image: <ImageIcon size={16} />, video: <FileVideo size={16} />, audio: <FileAudio size={16} />, html: <FileText size={16} />, table: <FileSpreadsheet size={16} />, text: <FileCode2 size={16} />, unknown: <FileIcon size={16} /> }[kind];
}

async function prepare(file: File): Promise<Item> {
  const item: Item = { id: crypto.randomUUID(), file, url: URL.createObjectURL(file), kind: kindOf(file) };
  const ext = extensionOf(file.name);
  try {
    if (file.size > MAX_IMPORT_BYTES * 4) throw new Error('This file is larger than 200 MB.');
    if (item.kind === 'html') {
      if (ext === 'docx') { const { readDocxAsHTML } = await import('../../lib/docx'); item.html = await readDocxAsHTML(file); }
      else if (ext === 'md' || ext === 'markdown') item.html = markdownToHTML(await file.text());
      else item.html = sanitizeHTML(new DOMParser().parseFromString(await file.text(), 'text/html').body.innerHTML);
      item.text = new DOMParser().parseFromString(item.html, 'text/html').body.innerText;
    } else if (item.kind === 'table') {
      if (ext === 'xlsx') {
        const { importXLSX } = await import('../../lib/xlsx');
        const { createCalculator, formatValue } = await import('../../lib/formula');
        const sheets: SpreadsheetSheet[] = await importXLSX(file);
        const calc = createCalculator(sheets);
        item.tables = sheets.map(s => {
          let rows = 0; let cols = 0;
          Object.keys(s.data).forEach(k => { const [r, c] = k.split(':').map(Number); rows = Math.max(rows, r + 1); cols = Math.max(cols, c + 1); });
          return { name: s.name, rows: Array.from({ length: Math.min(rows, 2000) }, (_, r) => Array.from({ length: cols }, (_, c) => (s.data[cellKey(r, c)] ? formatValue(calc.value(s, r, c)) : ''))) };
        });
      } else item.tables = [{ name: file.name, rows: parseCSV(await file.text(), ext === 'tsv' ? '\t' : undefined).slice(0, 5000) }];
    } else if (item.kind === 'text') {
      let text = await file.text();
      if (ext === 'json') { try { text = JSON.stringify(JSON.parse(text), null, 2); } catch { /* show as-is */ } }
      item.text = text.slice(0, 2_000_000);
    }
  } catch (e) { item.error = e instanceof Error ? e.message : 'This file could not be read.'; }
  return item;
}

export default function Viewer() {
  const { toast, saveDoc } = useStore();
  const [items, setItems] = useState<Item[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [rotate, setRotate] = useState(0);
  const [tableIdx, setTableIdx] = useState(0);
  const [over, setOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [info, setInfo] = useState(true);
  const stageRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const active = items.find(i => i.id === activeId) ?? null;
  const itemsRef = useRef(items);
  itemsRef.current = items;
  useEffect(() => () => itemsRef.current.forEach(i => URL.revokeObjectURL(i.url)), []);
  useEffect(() => { setZoom(1); setRotate(0); setTableIdx(0); }, [activeId]);

  async function add(files: FileList | File[] | null) {
    if (!files || !files.length) return;
    setLoading(true);
    const prepared = await Promise.all(Array.from(files).slice(0, 20).map(prepare));
    setItems(list => [...list, ...prepared]);
    setActiveId(prepared[prepared.length - 1].id);
    setLoading(false);
  }
  function close(id: string) {
    const item = items.find(i => i.id === id);
    if (item) URL.revokeObjectURL(item.url);
    const rest = items.filter(i => i.id !== id);
    setItems(rest);
    if (activeId === id) setActiveId(rest[rest.length - 1]?.id ?? null);
  }
  async function edit() {
    if (!active) return;
    try { const doc = await importToDocument(active.file); if (await saveDoc(doc)) { toast(`${active.file.name} opened for editing`); navigate(`/app/${doc.type === 'document' ? 'doc' : 'sheet'}/${doc.id}`); } }
    catch (e) { toast(e instanceof Error ? e.message : 'This file cannot be edited.', 'error'); }
  }
  const editable = active && [...DOC_EXT, ...SHEET_EXT].includes(extensionOf(active.file.name));
  const textStats = useMemo(() => (active?.text ? analyzeText(active.text.slice(0, 300000)) : null), [active]);
  const srcDoc = active?.html ? `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><style>${FRAME_CSS}</style></head><body>${active.html}</body></html>` : '';
  const table = active?.tables?.[tableIdx];

  return (
    <div className="viewer" onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={e => { if (e.currentTarget === e.target) setOver(false); }} onDrop={e => { e.preventDefault(); setOver(false); void add(e.dataTransfer.files); }}>
      <input ref={inputRef} type="file" multiple hidden onChange={e => { void add(e.target.files); e.currentTarget.value = ''; }} />
      <div className="viewer-top">
        <div className="viewer-tabs" role="tablist">
          {items.map(i => (
            <div key={i.id} className={`viewer-tab ${i.id === activeId ? 'on' : ''}`} role="tab" aria-selected={i.id === activeId}>
              <button onClick={() => setActiveId(i.id)}>{iconFor(i.kind)}<span>{i.file.name}</span></button>
              <button className="x" onClick={() => close(i.id)} aria-label={`Close ${i.file.name}`}><X size={13} /></button>
            </div>
          ))}
          <button className="btn btn-ghost btn-sm" onClick={() => inputRef.current?.click()}><FileUp size={15} /> Open files</button>
        </div>
        {active && (
          <div className="viewer-tools">
            {active.kind !== 'pdf' && active.kind !== 'video' && active.kind !== 'audio' && <>
              <button className="tb" onClick={() => setZoom(z => Math.max(0.25, +(z - 0.1).toFixed(2)))} aria-label="Zoom out" title="Zoom out"><Minus size={15} /></button>
              <span className="zoom-val">{Math.round(zoom * 100)}%</span>
              <button className="tb" onClick={() => setZoom(z => Math.min(4, +(z + 0.1).toFixed(2)))} aria-label="Zoom in" title="Zoom in"><Plus size={15} /></button>
            </>}
            {active.kind === 'image' && <button className="tb" onClick={() => setRotate(r => (r + 90) % 360)} aria-label="Rotate" title="Rotate"><RotateCw size={15} /></button>}
            <button className="tb" onClick={() => void stageRef.current?.requestFullscreen?.()} aria-label="Full screen" title="Full screen"><Maximize2 size={15} /></button>
            <button className={`tb ${info ? 'is-active' : ''}`} onClick={() => setInfo(v => !v)} aria-label="File details" title="File details"><Info size={15} /></button>
            <button className="btn btn-ghost btn-sm" onClick={() => downloadFile(active.file, active.file.name)}><Download size={15} /> Download</button>
            {editable && <button className="btn btn-accent btn-sm" onClick={() => void edit()}><Pencil size={15} /> Edit a copy</button>}
          </div>
        )}
      </div>

      <div className="viewer-body">
        <div className="viewer-stage" ref={stageRef}>
          {!active ? (
            <div className={`dropzone ${over ? 'over' : ''}`}>
              <div className="dz-icon"><Eye size={30} /></div>
              <h2>Document Viewer</h2>
              <p>Drop files here or choose them to preview instantly. Files are read locally and never uploaded.</p>
              <button className="btn btn-accent" onClick={() => inputRef.current?.click()}>{loading ? 'Opening…' : 'Choose files'}</button>
              <div className="dz-formats">PDF · DOCX · XLSX · CSV · Markdown · HTML · TXT · JSON · Code · Images · Video · Audio</div>
            </div>
          ) : active.error ? (
            <div className="viewer-empty"><h3>Can’t preview this file</h3><p>{active.error}</p></div>
          ) : active.kind === 'pdf' ? (
            <iframe className="pdf-frame" src={active.url} title={active.file.name} />
          ) : active.kind === 'image' ? (
            <div className="img-stage"><img src={active.url} alt={active.file.name} style={{ transform: `scale(${zoom}) rotate(${rotate}deg)` }} /></div>
          ) : active.kind === 'video' ? (
            <video className="media" src={active.url} controls />
          ) : active.kind === 'audio' ? (
            <div className="audio-stage"><FileAudio size={48} /><p>{active.file.name}</p><audio src={active.url} controls /></div>
          ) : active.kind === 'html' ? (
            <iframe className="doc-frame" sandbox="" srcDoc={srcDoc} title={active.file.name} style={{ zoom }} />
          ) : active.kind === 'table' && table ? (
            <div className="table-stage">
              {active.tables!.length > 1 && <div className="seg">{active.tables!.map((t, i) => <button key={i} className={i === tableIdx ? 'on' : ''} onClick={() => setTableIdx(i)}>{t.name}</button>)}</div>}
              <div className="table-scroll" style={{ zoom }}>
                <table className="preview-table">
                  <thead><tr><th />{Array.from({ length: Math.max(0, ...table.rows.map(r => r.length)) }, (_, c) => <th key={c}>{colName(c)}</th>)}</tr></thead>
                  <tbody>{table.rows.slice(0, 2000).map((row, r) => <tr key={r}><th>{r + 1}</th>{row.map((v, c) => <td key={c}>{v}</td>)}</tr>)}</tbody>
                </table>
              </div>
            </div>
          ) : active.kind === 'text' ? (
            <pre className="code-view" style={{ zoom }}>{(active.text ?? '').split('\n').slice(0, 20000).map((line, i) => <div key={i}><span className="ln">{i + 1}</span><span>{line || ' '}</span></div>)}</pre>
          ) : (
            <div className="viewer-empty"><h3>Preview not available</h3><p>This file type can’t be displayed in the browser, but you can still download it.</p></div>
          )}
        </div>
        {active && info && (
          <aside className="viewer-info" aria-label="File details">
            <h4>Details</h4>
            <dl>
              <dt>Name</dt><dd>{active.file.name}</dd>
              <dt>Type</dt><dd>{extensionOf(active.file.name) ? `${extensionOf(active.file.name).toUpperCase()} file` : active.file.type || 'Unknown'}</dd>
              <dt>Size</dt><dd>{formatBytes(active.file.size)}</dd>
              <dt>Modified</dt><dd>{new Date(active.file.lastModified).toLocaleString()}</dd>
              {active.tables && <><dt>Sheets</dt><dd>{active.tables.length}</dd><dt>Rows</dt><dd>{table?.rows.length.toLocaleString()}</dd></>}
              {textStats && textStats.words > 0 && <><dt>Words</dt><dd>{textStats.words.toLocaleString()}</dd><dt>Reading time</dt><dd>{formatMinutes(textStats.readingMinutes)}</dd><dt>Readability</dt><dd>{textStats.gradeLabel}</dd></>}
            </dl>
            <p className="private-note"><ShieldCheck size={14} /> Rendered in a sandbox with scripts disabled. Nothing is uploaded.</p>
            {editable && <button className="btn btn-accent btn-sm full" onClick={() => void edit()}><Pencil size={15} /> Edit a copy in SamosaOffice</button>}
          </aside>
        )}
      </div>
      {over && active && <div className="drop-overlay">Drop to open</div>}
    </div>
  );
}

