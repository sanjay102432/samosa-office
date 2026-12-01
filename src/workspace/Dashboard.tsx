import { useEffect, useMemo, useRef, useState } from 'react';
import { FileText, FileSpreadsheet, FileUp, MoreVertical, Pencil, Copy, Download, Trash2, Eye, LayoutGrid, List as ListIcon, Sparkles, ShieldCheck, Command } from 'lucide-react';
import type { AnyDocument, WorkDocument } from '../types';
import { useStore } from '../app/store';
import { navigate } from '../app/router';
import { TEMPLATES, normalizeDocument, sheetToMatrix } from '../lib/documents';
import { downloadFile, toCSV, uid } from '../lib/files';
import { htmlToText } from '../lib/sanitize';
import AppTopBar from './AppTopBar';
import { importToDocument, IMPORT_ACCEPT } from './importers';

const isDoc = (d: AnyDocument) => d.type === 'document' || d.type === 'presentation';
const openPath = (d: AnyDocument) => `/app/${isDoc(d) ? 'doc' : 'sheet'}/${d.id}`;

function when(ts: number) {
  const diff = Date.now() - ts;
  if (diff < 60_000) return 'Just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} min ago`;
  if (new Date(ts).toDateString() === new Date().toDateString()) return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: new Date(ts).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
}

function preview(doc: AnyDocument): string {
  if (doc.type === 'document') return htmlToText(doc.content).slice(0, 220);
  if (doc.type === 'spreadsheet') return sheetToMatrix(doc.sheets[0] ?? { data: {} } as never).slice(0, 6).map(r => r.slice(0, 4).join('  ')).join('\n');
  return '';
}

function TemplateThumb({ id, kind }: { id: string; kind: 'document' | 'spreadsheet' }) {
  if (kind === 'spreadsheet') return (
    <div className="thumb sheet-thumb" aria-hidden="true">
      {id === 'blank-sheet' ? <span className="thumb-plus">+</span> : Array.from({ length: 6 }, (_, r) => <div key={r} className={`tr ${r === 0 ? 'h' : ''}`}>{Array.from({ length: 4 }, (_, c) => <i key={c} />)}</div>)}
    </div>
  );
  return (
    <div className="thumb doc-thumb" aria-hidden="true">
      {id === 'blank-doc' ? <span className="thumb-plus">+</span> : <><b className={id === 'resume' ? 'center' : ''} /><i /><i /><i className="short" /><b className="sm" /><i /><i className="short" /></>}
    </div>
  );
}

export default function Dashboard() {
  const { docs, docsLoaded, saveDoc, removeDoc, toast, settings } = useStore();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'docs' | 'sheets'>('all');
  const [sort, setSort] = useState<'recent' | 'name'>('recent');
  const [view, setView] = useState<'list' | 'grid'>(() => (localStorage.getItem('samosa-view') === 'grid' ? 'grid' : 'list'));
  const [menu, setMenu] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => { localStorage.setItem('samosa-view', view); }, [view]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === '/' && !(e.target as HTMLElement).closest('input,textarea,[contenteditable]')) { e.preventDefault(); document.querySelector<HTMLInputElement>('.app-search input')?.focus(); } };
    const onDown = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('.row-menu')) setMenu(null); };
    window.addEventListener('keydown', onKey); document.addEventListener('mousedown', onDown);
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onDown); };
  }, []);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return docs.filter(d => (filter === 'all' || (filter === 'docs' ? isDoc(d) : !isDoc(d))) && (!q || d.name.toLowerCase().includes(q) || (d.type === 'document' && d.content.toLowerCase().includes(q))))
      .sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : b.updatedAt - a.updatedAt));
  }, [docs, query, filter, sort]);

  async function create(id: string) {
    const doc = TEMPLATES.find(t => t.id === id)!.create();
    if (await saveDoc(doc)) navigate(openPath(doc));
  }
  async function importFiles(files: FileList | null) {
    if (!files?.length) return;
    let last: WorkDocument | null = null;
    for (const file of Array.from(files).slice(0, 20)) {
      try { const doc = await importToDocument(file); if (await saveDoc(doc)) last = doc; }
      catch (e) { toast(e instanceof Error ? `${file.name}: ${e.message}` : `Could not open ${file.name}`, 'error'); }
    }
    if (last) { if (files.length === 1) navigate(openPath(last)); else toast(`${files.length} files imported`); }
  }
  async function duplicate(d: AnyDocument) {
    const copy = { ...normalizeDocument(d), id: uid(), name: `${d.name} (copy)`, createdAt: Date.now(), updatedAt: Date.now() };
    if (await saveDoc(copy)) toast('Copy created');
  }
  async function rename(d: AnyDocument, value: string) {
    setRenaming(null);
    const name = value.trim();
    if (!name || name === d.name) return;
    await saveDoc({ ...normalizeDocument(d), name, updatedAt: Date.now() });
  }
  async function remove(d: AnyDocument) {
    if (settings.confirmDelete && !window.confirm(`Delete “${d.name}” from this device? This cannot be undone.`)) return;
    try { await removeDoc(d.id); toast('File deleted'); } catch { toast('Could not delete this file.', 'error'); }
  }
  async function download(d: AnyDocument) {
    const doc = normalizeDocument(d);
    if (doc.type === 'document') { const { exportDocx } = await import('../lib/docx'); downloadFile(await exportDocx(doc.content, { landscape: doc.page?.orientation === 'landscape', size: doc.page?.size }), `${doc.name}.docx`); }
    else { try { const { exportXLSX } = await import('../lib/xlsx'); downloadFile(await exportXLSX(doc.sheets), `${doc.name}.xlsx`); } catch { downloadFile(toCSV(sheetToMatrix(doc.sheets[0])), `${doc.name}.csv`); } }
  }

  const docTemplates = TEMPLATES.filter(t => t.kind === 'document');
  const sheetTemplates = TEMPLATES.filter(t => t.kind === 'spreadsheet');
  const hour = new Date().getHours();

  return (
    <div className="dash" onDragOver={e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } }} onDragLeave={e => { if (e.currentTarget === e.target) setOver(false); }} onDrop={e => { e.preventDefault(); setOver(false); void importFiles(e.dataTransfer.files); }}>
      <AppTopBar path="/app" search={query} onSearch={setQuery} />
      <input ref={fileRef} type="file" multiple hidden accept={IMPORT_ACCEPT} onChange={e => { void importFiles(e.target.files); e.currentTarget.value = ''; }} />
      <section className="dash-start">
        <div className="dash-inner">
          <div className="dash-greet">
            <div>
              <h1>{hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'}</h1>
              <p>Start something new, or pick up where you left off.</p>
            </div>
            <div className="row-gap">
              <button className="btn btn-ghost" onClick={() => fileRef.current?.click()}><FileUp size={16} /> Open file</button>
              <button className="btn btn-ghost" onClick={() => navigate('/app/viewer')}><Eye size={16} /> Viewer</button>
            </div>
          </div>
          <h2 className="dash-label">Start a new document</h2>
          <div className="templates">
            {docTemplates.map(t => (
              <button key={t.id} className="template" onClick={() => void create(t.id)}>
                <TemplateThumb id={t.id} kind="document" />
                <strong>{t.name}</strong><span>{t.description}</span>
              </button>
            ))}
          </div>
          <h2 className="dash-label">Start a new spreadsheet</h2>
          <div className="templates">
            {sheetTemplates.map(t => (
              <button key={t.id} className="template" onClick={() => void create(t.id)}>
                <TemplateThumb id={t.id} kind="spreadsheet" />
                <strong>{t.name}</strong><span>{t.description}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="dash-files dash-inner">
        <div className="files-head">
          <h2>Recent files</h2>
          <div className="files-controls">
            <div className="seg">
              {(['all', 'docs', 'sheets'] as const).map(f => <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{{ all: 'All', docs: 'Documents', sheets: 'Spreadsheets' }[f]}</button>)}
            </div>
            <select className="tsel" value={sort} onChange={e => setSort(e.target.value as 'recent' | 'name')} aria-label="Sort files"><option value="recent">Last modified</option><option value="name">Name A–Z</option></select>
            <button className="icon-btn" onClick={() => setView(v => (v === 'list' ? 'grid' : 'list'))} aria-label={view === 'list' ? 'Grid view' : 'List view'} title={view === 'list' ? 'Grid view' : 'List view'}>{view === 'list' ? <LayoutGrid size={17} /> : <ListIcon size={17} />}</button>
          </div>
        </div>

        {!docsLoaded ? <div className="skeleton-list">{[0, 1, 2].map(i => <div key={i} className="skeleton" />)}</div>
          : list.length === 0 ? (
            <div className="empty-files">
              {docs.length ? <><h3>No files match “{query}”</h3><p>Try a different search or filter.</p></> : (
                <>
                  <div className="empty-art"><FileText size={26} /><FileSpreadsheet size={26} /></div>
                  <h3>Your files will appear here</h3>
                  <p>Create a document or spreadsheet above, or drag files anywhere on this page to import them. Everything stays on this device.</p>
                  <div className="row-gap center"><button className="btn btn-accent" onClick={() => void create('blank-doc')}>New document</button><button className="btn btn-ghost" onClick={() => void create('blank-sheet')}>New spreadsheet</button></div>
                </>
              )}
            </div>
          ) : (
            <div className={view === 'grid' ? 'file-grid' : 'file-list'} role="list">
              {view === 'list' && <div className="file-row head" aria-hidden="true"><span>Name</span><span>Type</span><span>Last modified</span><span /></div>}
              {list.map(d => (
                <div key={d.id} className={view === 'grid' ? 'file-card' : 'file-row'} role="listitem">
                  {view === 'grid' && <button className="file-preview" onClick={() => navigate(openPath(d))} aria-label={`Open ${d.name}`}><pre>{preview(d) || ' '}</pre></button>}
                  <div className="file-name">
                    <span className={`file-icon ${isDoc(d) ? 'doc' : 'sheet'}`}>{isDoc(d) ? <FileText size={16} /> : <FileSpreadsheet size={16} />}</span>
                    {renaming === d.id
                      ? <input autoFocus defaultValue={d.name} onBlur={e => void rename(d, e.target.value)} onKeyDown={e => { if (e.key === 'Enter') void rename(d, e.currentTarget.value); if (e.key === 'Escape') setRenaming(null); }} aria-label="New name" />
                      : <button onClick={() => navigate(openPath(d))}>{d.name}</button>}
                  </div>
                  {view === 'list' && <span className="file-type">{isDoc(d) ? 'Document' : 'Spreadsheet'}</span>}
                  <span className="file-date">{when(d.updatedAt)}</span>
                  <div className="row-menu">
                    <button className="icon-btn" onClick={() => setMenu(m => (m === d.id ? null : d.id))} aria-label={`Actions for ${d.name}`} aria-expanded={menu === d.id}><MoreVertical size={17} /></button>
                    {menu === d.id && (
                      <div className="popover popover-right menu" role="menu">
                        <button onClick={() => { setMenu(null); setRenaming(d.id); }}><Pencil size={15} /> Rename</button>
                        <button onClick={() => { setMenu(null); void duplicate(d); }}><Copy size={15} /> Make a copy</button>
                        <button onClick={() => { setMenu(null); void download(d); }}><Download size={15} /> Download {isDoc(d) ? '.docx' : '.xlsx'}</button>
                        <button className="danger" onClick={() => { setMenu(null); void remove(d); }}><Trash2 size={15} /> Delete</button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        <div className="dash-tips">
          <div><Sparkles size={16} /><span><b>Samosa Lens</b> analyses clarity, tone and key topics, and writes summaries, all on your device.</span></div>
          <div><Command size={16} /><span>Press <kbd>Ctrl</kbd> <kbd>K</kbd> anywhere to search commands and files.</span></div>
          <div><ShieldCheck size={16} /><span>No accounts, no uploads. Back up your files from Settings.</span></div>
        </div>
      </section>
      {over && <div className="drop-overlay">Drop files to import</div>}
    </div>
  );
}
