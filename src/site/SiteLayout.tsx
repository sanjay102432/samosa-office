import { useEffect, useState, type ReactNode } from 'react';
import { Menu, Moon, Sun, X, ShieldCheck } from 'lucide-react';
import { CONTACT, GitHubLogo, LinkedInLogo, Wordmark } from '../components/Brand';
import { navigate } from '../app/router';
import { useStore } from '../app/store';

const LINKS = [
  { to: '/#features', label: 'Features' },
  { to: '/#lens', label: 'Samosa Lens' },
  { to: '/guide', label: 'User guide' },
  { to: '/faq', label: 'FAQ' },
  { to: '/contact', label: 'Contact' },
];

export function go(to: string) {
  const [path, anchor] = to.split('#');
  if (anchor) {
    navigate(path || '/');
    window.setTimeout(() => document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  } else { navigate(to); window.scrollTo({ top: 0 }); }
}

export default function SiteLayout({ path, children }: { path: string; children: ReactNode }) {
  const { updateSettings } = useStore();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const dark = document.documentElement.classList.contains('dark');
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => setOpen(false), [path]);
  return (
    <div className="site">
      <a className="skip-link" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to content</a>
      <header className={`site-nav ${scrolled ? 'scrolled' : ''}`}>
        <div className="site-nav-inner">
          <button className="brand-btn" onClick={() => go('/')} aria-label="SamosaOffice home"><Wordmark size={32} /></button>
          <nav className={`site-links ${open ? 'open' : ''}`} aria-label="Main">
            {LINKS.map(l => <button key={l.to} className={path === l.to ? 'on' : ''} onClick={() => go(l.to)}>{l.label}</button>)}
            <button className="btn btn-accent mobile-cta" onClick={() => navigate('/app')}>Open SamosaOffice</button>
          </nav>
          <div className="site-nav-actions">
            <button className="icon-btn" onClick={() => updateSettings({ theme: dark ? 'light' : 'dark' })} aria-label="Toggle theme" title="Toggle theme">{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
            <button className="btn btn-accent nav-cta" onClick={() => navigate('/app')}>Open app</button>
            <button className="icon-btn menu-btn" onClick={() => setOpen(o => !o)} aria-label="Menu" aria-expanded={open}>{open ? <X size={20} /> : <Menu size={20} />}</button>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1}>{children}</main>
      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-brand">
            <Wordmark size={30} />
            <p>A private office suite for documents, spreadsheets and files. It runs entirely in your browser.</p>
            <p className="footer-safe"><ShieldCheck size={15} /> No accounts · No uploads · No trackers</p>
          </div>
          <div className="footer-cols">
            <div><h4>Product</h4><button onClick={() => navigate('/app')}>Open workspace</button><button onClick={() => go('/#features')}>Features</button><button onClick={() => go('/#lens')}>Samosa Lens</button><button onClick={() => navigate('/app/viewer')}>Document viewer</button></div>
            <div><h4>Help</h4><button onClick={() => go('/guide')}>User manual</button><button onClick={() => go('/faq')}>FAQ</button><button onClick={() => navigate('/app/settings')}>Settings</button><button onClick={() => go('/contact')}>Contact</button></div>
            <div><h4>Connect</h4><a href={CONTACT.github} target="_blank" rel="noopener noreferrer"><GitHubLogo size={16} /> GitHub</a><a href={CONTACT.linkedin} target="_blank" rel="noopener noreferrer"><LinkedInLogo size={16} /> LinkedIn</a></div>
          </div>
        </div>
        <div className="footer-base"><span>© {new Date().getFullYear()} SamosaOffice · Built by {CONTACT.name}</span><span>MIT licensed</span></div>
      </footer>
    </div>
  );
}
