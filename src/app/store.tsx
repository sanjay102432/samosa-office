import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AnyDocument, WorkDocument } from '../types';
import { applySettings, loadSettings, persistSettings, type Settings } from '../lib/settings';
import { clearAllDocuments, deleteDocument, getAllDocuments, saveDocument } from '../lib/storage';

export type ToastKind = 'success' | 'error' | 'info';
export interface ToastItem { id: number; message: string; kind: ToastKind; }
export interface Command { id: string; label: string; group: string; hint?: string; keywords?: string; run: () => void; }

interface Store {
  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => void;
  docs: AnyDocument[];
  docsLoaded: boolean;
  saveDoc: (doc: WorkDocument) => Promise<boolean>;
  removeDoc: (id: string) => Promise<void>;
  clearDocs: () => Promise<void>;
  refreshDocs: () => Promise<void>;
  toast: (message: string, kind?: ToastKind) => void;
  toasts: ToastItem[];
  dismissToast: (id: number) => void;
  commands: Command[];
  setScopedCommands: (scope: string, commands: Command[]) => void;
  paletteOpen: boolean;
  setPaletteOpen: (open: boolean) => void;
}

const Ctx = createContext<Store | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [docs, setDocs] = useState<AnyDocument[]>([]);
  const [docsLoaded, setDocsLoaded] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [scoped, setScoped] = useState<Record<string, Command[]>>({});
  const [paletteOpen, setPaletteOpen] = useState(false);
  const toastId = useRef(0);

  useEffect(() => {
    applySettings(settings);
    persistSettings(settings);
    if (settings.theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applySettings(settings);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [settings]);

  const toast = useCallback((message: string, kind: ToastKind = 'success') => {
    const id = ++toastId.current;
    setToasts(list => [...list.slice(-3), { id, message, kind }]);
    window.setTimeout(() => setToasts(list => list.filter(t => t.id !== id)), kind === 'error' ? 6000 : 3200);
  }, []);
  const dismissToast = useCallback((id: number) => setToasts(list => list.filter(t => t.id !== id)), []);

  const refreshDocs = useCallback(async () => {
    try { setDocs(await getAllDocuments()); }
    catch { toast('Local storage is unavailable in this browser mode. Files can still be exported.', 'error'); }
    finally { setDocsLoaded(true); }
  }, [toast]);
  useEffect(() => { void refreshDocs(); }, [refreshDocs]);

  const saveDoc = useCallback(async (doc: WorkDocument) => {
    try {
      await saveDocument(doc);
      setDocs(list => [doc, ...list.filter(d => d.id !== doc.id)]);
      return true;
    } catch {
      toast('Could not save. Browser storage may be full or blocked.', 'error');
      return false;
    }
  }, [toast]);
  const removeDoc = useCallback(async (id: string) => { await deleteDocument(id); setDocs(list => list.filter(d => d.id !== id)); }, []);
  const clearDocs = useCallback(async () => { await clearAllDocuments(); setDocs([]); }, []);
  const updateSettings = useCallback((patch: Partial<Settings>) => setSettings(s => ({ ...s, ...patch })), []);
  const setScopedCommands = useCallback((scope: string, commands: Command[]) => setScoped(s => {
    const next = { ...s };
    if (commands.length) next[scope] = commands; else delete next[scope];
    return next;
  }), []);
  const commands = useMemo(() => Object.values(scoped).flat(), [scoped]);

  const value = useMemo<Store>(() => ({ settings, updateSettings, docs, docsLoaded, saveDoc, removeDoc, clearDocs, refreshDocs, toast, toasts, dismissToast, commands, setScopedCommands, paletteOpen, setPaletteOpen }),
    [settings, updateSettings, docs, docsLoaded, saveDoc, removeDoc, clearDocs, refreshDocs, toast, toasts, dismissToast, commands, setScopedCommands, paletteOpen]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const store = useContext(Ctx);
  if (!store) throw new Error('useStore must be used inside AppProvider');
  return store;
}

/** Registers commands for the command palette while the calling component is mounted. */
export function useCommands(scope: string, commands: Command[]) {
  const { setScopedCommands } = useStore();
  const ref = useRef(commands);
  ref.current = commands;
  const signature = commands.map(c => c.id + c.label).join('|');
  useEffect(() => {
    setScopedCommands(scope, ref.current.map(c => ({ ...c, run: () => ref.current.find(x => x.id === c.id)?.run() })));
  }, [scope, signature, setScopedCommands]);
  useEffect(() => () => setScopedCommands(scope, []), [scope, setScopedCommands]);
}
