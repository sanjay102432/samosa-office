export type Theme = 'light' | 'dark' | 'system';
export type Accent = 'saffron' | 'indigo' | 'emerald' | 'rose' | 'sky' | 'graphite';
export type Currency = 'USD' | 'EUR' | 'GBP' | 'INR' | 'JPY';

export interface Settings {
  theme: Theme;
  accent: Accent;
  density: 'comfortable' | 'compact';
  reduceMotion: boolean;
  fontFamily: string;
  fontSize: number;
  pageSize: 'a4' | 'letter' | 'legal';
  spellcheck: boolean;
  autosave: boolean;
  autosaveDelay: number;
  showLens: boolean;
  currency: Currency;
  confirmDelete: boolean;
  gridlines: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  accent: 'saffron',
  density: 'comfortable',
  reduceMotion: false,
  fontFamily: 'Georgia',
  fontSize: 16,
  pageSize: 'a4',
  spellcheck: true,
  autosave: true,
  autosaveDelay: 900,
  showLens: true,
  currency: 'USD',
  confirmDelete: true,
  gridlines: true,
};

export const ACCENTS: Record<Accent, { label: string; color: string; strong: string }> = {
  saffron: { label: 'Saffron', color: '#e8731a', strong: '#c25a0b' },
  indigo: { label: 'Indigo', color: '#5b5bd6', strong: '#4342b5' },
  emerald: { label: 'Emerald', color: '#12a170', strong: '#0b7f58' },
  rose: { label: 'Rose', color: '#e5484d', strong: '#c2343a' },
  sky: { label: 'Sky', color: '#0a8fd6', strong: '#0670aa' },
  graphite: { label: 'Graphite', color: '#55524d', strong: '#34322e' },
};

export const FONT_CHOICES = ['Georgia', 'Times New Roman', 'Arial', 'Helvetica', 'Verdana', 'Trebuchet MS', 'Garamond', 'Courier New', 'Lora', 'Open Sans', 'system-ui'];

const KEY = 'samosa-settings-v2';

export function loadSettings(): Settings {
  try {
    const legacyDark = localStorage.getItem('samosa-office-theme');
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : legacyDark ? { theme: legacyDark === 'dark' ? 'dark' : 'light' } : {};
    const merged = { ...DEFAULT_SETTINGS, ...(parsed && typeof parsed === 'object' ? parsed : {}) } as Settings;
    if (!(merged.accent in ACCENTS)) merged.accent = 'saffron';
    return merged;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function persistSettings(settings: Settings) {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* storage may be unavailable in private mode */ }
}

export function applySettings(settings: Settings) {
  const root = document.documentElement;
  const dark = settings.theme === 'dark' || (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  root.classList.toggle('dark', dark);
  root.classList.toggle('compact', settings.density === 'compact');
  root.classList.toggle('reduce-motion', settings.reduceMotion);
  const accent = ACCENTS[settings.accent];
  root.style.setProperty('--accent', accent.color);
  root.style.setProperty('--accent-strong', accent.strong);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#12100e' : '#fbf8f3');
}
