import { useEffect, useRef, useState } from 'react';
import { Monitor, Moon, Sun, Download, Upload, Trash2, HardDrive, ShieldCheck, RotateCcw } from 'lucide-react';
import { useStore } from '../app/store';
import { ACCENTS, DEFAULT_SETTINGS, FONT_CHOICES, type Accent, type Currency, type Theme } from '../lib/settings';
import { requestPersistence, storageEstimate } from '../lib/storage';
import { downloadFile, formatBytes, pickFile } from '../lib/files';
import { normalizeDocument } from '../lib/documents';
import { sanitizeHTML } from '../lib/sanitize';
import type { AnyDocument } from '../types';
import { Switch } from '../components/ui';
import { CONTACT, GitHubLogo, LinkedInLogo } from '../components/Brand';
import AppTopBar from './AppTopBar';

const SECTIONS = ['Appearance', 'Editing', 'Spreadsheets', 'Data & privacy', 'About'] as const;

export default function SettingsPage() {
  const { settings, updateSettings, docs, saveDoc, clearDocs, toast, refreshDocs } = useStore();
  const [estimate, setEstimate] = useState<{ usage: number; quota: number } | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [section, setSection] = useState<typeof SECTIONS[number]>('Appearance');
  const refs = useRef<Record<string, HTMLElement | null>>({});
  useEffect(() => { void storageEstimate().then(setEstimate); void navigator.storage?.persisted?.().then(setPersisted); }, [docs.length]);

  const backup = () => {
    downloadFile(JSON.stringify({ app: 'SamosaOffice', version: 2, exportedAt: new Date().toISOString(), documents: docs }, null, 2), `samosaoffice-backup-${new Date().toISOString().slice(0, 10)}.json`, 'application/json');
    toast(`Backed up ${docs.length} file${docs.length === 1 ? '' : 's'}`);
  };
  const restore = async () => {
    const file = await pickFile('.json,application/json');
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const list: AnyDocument[] = Array.isArray(parsed?.documents) ? parsed.documents : [];
      let count = 0;
      for (const raw of list.slice(0, 5000)) {
        if (!raw || typeof raw.id !== 'string' || typeof raw.name !== 'string' || !['document', 'spreadsheet', 'csv', 'presentation'].includes(raw.type)) continue;
        const doc = normalizeDocument(raw);
        if (doc.type === 'document') doc.content = sanitizeHTML(String(doc.content ?? ''));
        if (await saveDoc({ ...doc, name: doc.name.slice(0, 200), updatedAt: Number(doc.updatedAt) || Date.now(), createdAt: Number(doc.createdAt) || Date.now() })) count++;
      }
      await refreshDocs();
      toast(count ? `Restored ${count} file${count === 1 ? '' : 's'}` : 'No valid files found in that backup.', count ? 'success' : 'error');
    } catch { toast('That file is not a valid SamosaOffice backup.', 'error'); }
  };
  const wipe = async () => {
    if (!window.confirm(`Permanently delete all ${docs.length} files stored on this device? Download a backup first if you need them.`)) return;
    await clearDocs(); toast('All local files deleted');
  };
  const go = (s: typeof SECTIONS[number]) => { setSection(s); refs.current[s]?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  return (
    <div className="settings-page">
      <AppTopBar path="/app/settings" />
      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings sections">
          <h1>Settings</h1>
          {SECTIONS.map(s => <button key={s} className={section === s ? 'on' : ''} onClick={() => go(s)}>{s}</button>)}
        </nav>
        <div className="settings-main">
          <section ref={el => { refs.current.Appearance = el; }} className="settings-card">
            <h2>Appearance</h2>
            <div className="setting">
              <div><strong>Theme</strong><small>Follow your system or choose a mode.</small></div>
              <div className="seg">{([['light', <Sun key="s" size={15} />, 'Light'], ['dark', <Moon key="m" size={15} />, 'Dark'], ['system', <Monitor key="c" size={15} />, 'System']] as [Theme, JSX.Element, string][]).map(([v, icon, label]) => <button key={v} className={settings.theme === v ? 'on' : ''} onClick={() => updateSettings({ theme: v })}>{icon} {label}</button>)}</div>
            </div>
            <div className="setting">
              <div><strong>Accent color</strong><small>Used for buttons, selections and highlights.</small></div>
              <div className="accent-picks">{(Object.keys(ACCENTS) as Accent[]).map(a => <button key={a} className={settings.accent === a ? 'on' : ''} style={{ background: ACCENTS[a].color }} onClick={() => updateSettings({ accent: a })} aria-label={ACCENTS[a].label} title={ACCENTS[a].label} />)}</div>
            </div>
            <Switch label="Compact density" description="Tighter spacing to fit more on screen." checked={settings.density === 'compact'} onChange={v => updateSettings({ density: v ? 'compact' : 'comfortable' })} />
            <Switch label="Reduce motion" description="Turn off animations and smooth scrolling." checked={settings.reduceMotion} onChange={v => updateSettings({ reduceMotion: v })} />
          </section>

          <section ref={el => { refs.current.Editing = el; }} className="settings-card">
            <h2>Editing</h2>
            <div className="setting">
              <div><strong>Default font</strong><small>Used for document pages.</small></div>
              <select className="tsel" value={settings.fontFamily} onChange={e => updateSettings({ fontFamily: e.target.value })}>{FONT_CHOICES.map(f => <option key={f} value={f}>{f === 'system-ui' ? 'System' : f}</option>)}</select>
            </div>
            <div className="setting">
              <div><strong>Default text size</strong><small>{settings.fontSize}px base size.</small></div>
              <input type="range" min={12} max={22} value={settings.fontSize} onChange={e => updateSettings({ fontSize: Number(e.target.value) })} aria-label="Default text size" />
            </div>
            <Switch label="Autosave" description="Save automatically while you type." checked={settings.autosave} onChange={v => updateSettings({ autosave: v })} />
            {settings.autosave && (
              <div className="setting">
                <div><strong>Autosave delay</strong><small>How long to wait after your last change.</small></div>
                <select className="tsel" value={settings.autosaveDelay} onChange={e => updateSettings({ autosaveDelay: Number(e.target.value) })}><option value={500}>0.5 seconds</option><option value={900}>1 second</option><option value={2000}>2 seconds</option><option value={5000}>5 seconds</option></select>
              </div>
            )}
            <Switch label="Spell check" description="Use your browser’s built-in spell checker." checked={settings.spellcheck} onChange={v => updateSettings({ spellcheck: v })} />
            <Switch label="Open Samosa Lens automatically" description="Show writing insights beside documents on wide screens." checked={settings.showLens} onChange={v => updateSettings({ showLens: v })} />
          </section>

          <section ref={el => { refs.current.Spreadsheets = el; }} className="settings-card">
            <h2>Spreadsheets</h2>
            <div className="setting">
              <div><strong>Currency</strong><small>Used by the currency number format.</small></div>
              <select className="tsel" value={settings.currency} onChange={e => updateSettings({ currency: e.target.value as Currency })}>{(['USD', 'EUR', 'GBP', 'INR', 'JPY'] as Currency[]).map(c => <option key={c} value={c}>{c}</option>)}</select>
            </div>
            <Switch label="Show gridlines" checked={settings.gridlines} onChange={v => updateSettings({ gridlines: v })} />
            <Switch label="Confirm before deleting" description="Ask before deleting files and sheets." checked={settings.confirmDelete} onChange={v => updateSettings({ confirmDelete: v })} />
          </section>

          <section ref={el => { refs.current['Data & privacy'] = el; }} className="settings-card">
            <h2>Data &amp; privacy</h2>
            <div className="storage-meter">
              <HardDrive size={20} />
              <div>
                <strong>{docs.length} file{docs.length === 1 ? '' : 's'} on this device</strong>
                <small>{estimate ? `${formatBytes(estimate.usage)} used of ${formatBytes(estimate.quota)} available to this site` : 'Storage estimate unavailable'}</small>
                {estimate && <div className="meter"><span style={{ width: `${Math.max(1, Math.min(100, (estimate.usage / Math.max(1, estimate.quota)) * 100))}%` }} /></div>}
              </div>
            </div>
            <div className="setting">
              <div><strong>Persistent storage</strong><small>{persisted ? 'Granted. The browser will not clear your files automatically.' : 'Ask the browser not to clear your files when storage runs low.'}</small></div>
              <button className="btn btn-ghost btn-sm" disabled={!!persisted} onClick={() => void requestPersistence().then(ok => { setPersisted(ok); toast(ok ? 'Persistent storage granted' : 'The browser declined. Keep regular backups.', ok ? 'success' : 'info'); })}>{persisted ? 'Enabled' : 'Request'}</button>
            </div>
            <div className="setting">
              <div><strong>Backup &amp; restore</strong><small>Download every file as one JSON backup, or restore from one.</small></div>
              <div className="row-gap"><button className="btn btn-ghost btn-sm" onClick={backup} disabled={!docs.length}><Download size={15} /> Backup</button><button className="btn btn-ghost btn-sm" onClick={() => void restore()}><Upload size={15} /> Restore</button></div>
            </div>
            <div className="setting danger-zone">
              <div><strong>Delete all local data</strong><small>Permanently removes every file stored by SamosaOffice in this browser.</small></div>
              <button className="btn btn-danger btn-sm" onClick={() => void wipe()} disabled={!docs.length}><Trash2 size={15} /> Delete all</button>
            </div>
            <p className="private-note"><ShieldCheck size={14} /> SamosaOffice has no server, no analytics and no trackers. Your files never leave this browser unless you download them.</p>
          </section>

          <section ref={el => { refs.current.About = el; }} className="settings-card">
            <h2>About</h2>
            <p className="muted">SamosaOffice 2.0 is a privacy-first office suite with documents, spreadsheets, a viewer and Samosa Lens, all running locally in your browser.</p>
            <div className="row-gap">
              <a className="social-btn" href={CONTACT.github} target="_blank" rel="noopener noreferrer"><GitHubLogo size={18} /> GitHub</a>
              <a className="social-btn" href={CONTACT.linkedin} target="_blank" rel="noopener noreferrer"><LinkedInLogo size={18} /> LinkedIn</a>
              <button className="btn btn-ghost btn-sm" onClick={() => { updateSettings(DEFAULT_SETTINGS); toast('Settings reset to defaults'); }}><RotateCcw size={15} /> Reset settings</button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
