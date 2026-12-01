import { Moon, Search, Settings, Sun, Eye, Home, HelpCircle, Command } from 'lucide-react';
import { Wordmark } from '../components/Brand';
import { navigate } from '../app/router';
import { useStore } from '../app/store';

export default function AppTopBar({ path, search, onSearch }: { path: string; search?: string; onSearch?: (v: string) => void }) {
  const { updateSettings, setPaletteOpen } = useStore();
  const dark = document.documentElement.classList.contains('dark');
  const tabs = [
    { to: '/app', label: 'Home', icon: <Home size={16} /> },
    { to: '/app/viewer', label: 'Viewer', icon: <Eye size={16} /> },
    { to: '/app/settings', label: 'Settings', icon: <Settings size={16} /> },
  ];
  return (
    <header className="app-top">
      <button className="brand-btn" onClick={() => navigate('/')} aria-label="SamosaOffice website"><Wordmark size={30} /></button>
      {onSearch ? (
        <label className="app-search">
          <Search size={17} />
          <input value={search} onChange={e => onSearch(e.target.value)} placeholder="Search your files" aria-label="Search files" />
          <kbd>/</kbd>
        </label>
      ) : <span className="grow" />}
      <nav className="app-tabs" aria-label="Workspace">
        {tabs.map(t => <button key={t.to} className={path === t.to ? 'on' : ''} onClick={() => navigate(t.to)}>{t.icon}<span>{t.label}</span></button>)}
      </nav>
      <div className="app-top-actions">
        <button className="icon-btn" onClick={() => setPaletteOpen(true)} title="Command palette (Ctrl+K)" aria-label="Command palette"><Command size={18} /></button>
        <button className="icon-btn" onClick={() => navigate('/guide')} title="User manual" aria-label="User manual"><HelpCircle size={18} /></button>
        <button className="icon-btn" onClick={() => updateSettings({ theme: dark ? 'light' : 'dark' })} title={dark ? 'Light theme' : 'Dark theme'} aria-label="Toggle theme">{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
      </div>
    </header>
  );
}
