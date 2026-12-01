import { useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, FileSpreadsheet, FileText, Search } from 'lucide-react';
import { useStore, type Command } from '../app/store';
import { navigate } from '../app/router';
import { TEMPLATES } from '../lib/documents';

function score(text: string, query: string): number {
  if (!query) return 1;
  const t = text.toLowerCase();
  const q = query.toLowerCase();
  if (t.startsWith(q)) return 3;
  if (t.includes(q)) return 2;
  let i = 0;
  for (const ch of t) if (ch === q[i]) i++;
  return i === q.length ? 1 : 0;
}

export default function CommandPalette() {
  const { paletteOpen, setPaletteOpen, commands, docs, settings, updateSettings, saveDoc } = useStore();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteOpen(!paletteOpen); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paletteOpen, setPaletteOpen]);
  useEffect(() => { if (paletteOpen) { setQuery(''); setActive(0); requestAnimationFrame(() => inputRef.current?.focus()); } }, [paletteOpen]);

  const all = useMemo<Command[]>(() => {
    const create = (id: string) => async () => { const doc = TEMPLATES.find(t => t.id === id)!.create(); if (await saveDoc(doc)) navigate(`/app/${doc.type === 'document' ? 'doc' : 'sheet'}/${doc.id}`); };
    const base: Command[] = [
      { id: 'nav-home', label: 'Go to workspace home', group: 'Navigate', run: () => navigate('/app') },
      { id: 'new-doc', label: 'New document', group: 'Create', hint: 'Word', run: create('blank-doc') },
      { id: 'new-sheet', label: 'New spreadsheet', group: 'Create', hint: 'Excel', run: create('blank-sheet') },
      ...TEMPLATES.filter(t => !t.id.startsWith('blank')).map(t => ({ id: `tpl-${t.id}`, label: `New from template: ${t.name}`, group: 'Create', run: create(t.id) })),
      { id: 'nav-viewer', label: 'Open document viewer', group: 'Navigate', run: () => navigate('/app/viewer') },
      { id: 'nav-settings', label: 'Open settings', group: 'Navigate', run: () => navigate('/app/settings') },
      { id: 'nav-guide', label: 'Read the user manual', group: 'Help', run: () => navigate('/guide') },
      { id: 'nav-faq', label: 'Frequently asked questions', group: 'Help', run: () => navigate('/faq') },
      { id: 'nav-contact', label: 'Contact the developer', group: 'Help', run: () => navigate('/contact') },
      { id: 'nav-landing', label: 'Go to website home', group: 'Navigate', run: () => navigate('/') },
      { id: 'theme', label: `Switch to ${document.documentElement.classList.contains('dark') ? 'light' : 'dark'} theme`, group: 'Preferences', run: () => updateSettings({ theme: document.documentElement.classList.contains('dark') ? 'light' : 'dark' }) },
      { id: 'density', label: `Use ${settings.density === 'compact' ? 'comfortable' : 'compact'} density`, group: 'Preferences', run: () => updateSettings({ density: settings.density === 'compact' ? 'comfortable' : 'compact' }) },
    ];
    const files: Command[] = docs.slice(0, 50).map(d => ({ id: `open-${d.id}`, label: d.name, group: 'Open file', hint: d.type === 'document' ? 'Document' : 'Spreadsheet', run: () => navigate(`/app/${d.type === 'document' || d.type === 'presentation' ? 'doc' : 'sheet'}/${d.id}`) }));
    return [...commands, ...base, ...files];
  }, [commands, docs, settings.density, updateSettings, saveDoc]);

  const results = useMemo(() => all.map(c => ({ c, s: Math.max(score(c.label, query), score(c.keywords ?? '', query) * 0.8, score(c.group, query) * 0.5) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 40).map(x => x.c), [all, query]);
  useEffect(() => { setActive(0); }, [query]);
  useEffect(() => { listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' }); }, [active]);

  if (!paletteOpen) return null;
  const run = (c: Command | undefined) => { if (!c) return; setPaletteOpen(false); window.setTimeout(c.run, 0); };
  let lastGroup = '';
  return (
    <div className="palette-backdrop" onMouseDown={() => setPaletteOpen(false)}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Command palette" onMouseDown={e => e.stopPropagation()}>
        <div className="palette-search">
          <Search size={18} />
          <input ref={inputRef} value={query} onChange={e => setQuery(e.target.value)} placeholder="Type a command, file name or action…" aria-label="Search commands"
            onKeyDown={e => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(results.length - 1, a + 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(0, a - 1)); }
              else if (e.key === 'Enter') { e.preventDefault(); run(results[active]); }
              else if (e.key === 'Escape') setPaletteOpen(false);
            }} />
          <kbd>Esc</kbd>
        </div>
        <div className="palette-list" ref={listRef} role="listbox">
          {results.length === 0 && <p className="palette-empty">No matching commands.</p>}
          {results.map((c, i) => {
            const header = c.group !== lastGroup ? c.group : null;
            lastGroup = c.group;
            return (
              <div key={c.id}>
                {header && <div className="palette-group">{header}</div>}
                <button role="option" aria-selected={i === active} data-active={i === active} className="palette-item" onMouseEnter={() => setActive(i)} onClick={() => run(c)}>
                  {c.group === 'Open file' ? (c.hint === 'Document' ? <FileText size={16} /> : <FileSpreadsheet size={16} />) : <span className="palette-dot" />}
                  <span>{c.label}</span>
                  {c.hint && <small>{c.hint}</small>}
                  {i === active && <CornerDownLeft size={14} className="palette-enter" />}
                </button>
              </div>
            );
          })}
        </div>
        <div className="palette-foot"><span><kbd>↑</kbd><kbd>↓</kbd> navigate</span><span><kbd>Enter</kbd> run</span><span><kbd>Ctrl</kbd><kbd>K</kbd> toggle</span></div>
      </div>
    </div>
  );
}
