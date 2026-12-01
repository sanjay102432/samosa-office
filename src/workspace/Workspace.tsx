import { lazy, Suspense, useMemo } from 'react';
import { useStore } from '../app/store';
import { navigate } from '../app/router';
import { normalizeDocument } from '../lib/documents';
import Dashboard from './Dashboard';
import AppTopBar from './AppTopBar';
import type { SpreadsheetDocument, TextDocument } from '../types';

const DocEditor = lazy(() => import('./doc/DocEditor'));
const SheetEditor = lazy(() => import('./sheet/SheetEditor'));
const Viewer = lazy(() => import('./viewer/Viewer'));
const SettingsPage = lazy(() => import('./SettingsPage'));

export function Loading({ label = 'Loading' }: { label?: string }) {
  return <div className="loading" role="status"><span className="loader" /><span>{label}…</span></div>;
}

function EditorRoute({ id, kind }: { id: string; kind: 'doc' | 'sheet' }) {
  const { docs, docsLoaded } = useStore();
  const raw = docs.find(d => d.id === id);
  // Normalize only when the file identity changes so editors keep their own state.
  const doc = useMemo(() => (raw ? normalizeDocument(raw) : null), [raw?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!docsLoaded) return <Loading label="Opening file" />;
  if (!doc) return (
    <div className="not-found">
      <h2>File not found</h2>
      <p>It may have been deleted, or it was created in another browser. Files are stored only on the device where they were made.</p>
      <button className="btn btn-accent" onClick={() => navigate('/app')}>Back to files</button>
    </div>
  );
  if (doc.type === 'document') return <DocEditor key={doc.id} doc={doc as TextDocument} />;
  return <SheetEditor key={doc.id} doc={doc as SpreadsheetDocument} />;
}

export default function Workspace({ path }: { path: string }) {
  const parts = path.split('/').filter(Boolean); // ['app', 'doc', id]
  let view: JSX.Element;
  if (parts[1] === 'doc' && parts[2]) view = <EditorRoute id={parts[2]} kind="doc" />;
  else if (parts[1] === 'sheet' && parts[2]) view = <EditorRoute id={parts[2]} kind="sheet" />;
  else if (parts[1] === 'viewer') view = <div className="app-page"><ViewerShell /></div>;
  else if (parts[1] === 'settings') view = <SettingsPage />;
  else view = <Dashboard />;
  return <div className="workspace"><Suspense fallback={<Loading />}>{view}</Suspense></div>;
}

function ViewerShell() {
  return <><AppTopBar path="/app/viewer" /><Viewer /></>;
}
