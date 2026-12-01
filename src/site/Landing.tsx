import { ArrowRight, FileText, FileSpreadsheet, Eye, Sparkles, ShieldCheck, WifiOff, UserX, Sigma, FileDown, BarChart3, Search, Command, LayoutTemplate, Save, Moon, Keyboard, Volume2, Lock, Check, Gauge } from 'lucide-react';
import { navigate } from '../app/router';
import { useStore } from '../app/store';
import { TEMPLATES } from '../lib/documents';
import { go } from './SiteLayout';

const FEATURES = [
  { icon: <Sigma size={20} />, title: '70+ spreadsheet functions', text: 'SUM, IF, VLOOKUP, XLOOKUP, SUMIF, INDEX/MATCH, dates and text, with circular-reference detection.' },
  { icon: <FileDown size={20} />, title: 'Word & Excel compatible', text: 'Open and save .docx and .xlsx, plus PDF, HTML, Markdown, CSV and plain text.' },
  { icon: <BarChart3 size={20} />, title: 'Charts in one click', text: 'Turn any range into bar, line, area or pie charts and download them as images.' },
  { icon: <Search size={20} />, title: 'Find & replace', text: 'Match case and whole words, with every result highlighted as you type.' },
  { icon: <Command size={20} />, title: 'Command palette', text: 'Press Ctrl+K to search every action, template and file.' },
  { icon: <LayoutTemplate size={20} />, title: 'Ready-made templates', text: 'Reports, letters, résumés, budgets, invoices and trackers.' },
  { icon: <Save size={20} />, title: 'Autosave & backups', text: 'Changes save to your device as you type, and you can back up everything to one file.' },
  { icon: <Volume2 size={20} />, title: 'Read aloud', text: 'Listen to your document or a selection using your device’s built-in voices.' },
  { icon: <Keyboard size={20} />, title: 'Keyboard first', text: 'Office-style shortcuts for formatting, navigation, editing and printing.' },
  { icon: <Moon size={20} />, title: 'Light & dark themes', text: 'Six accent colors, compact density and reduced-motion support.' },
  { icon: <Gauge size={20} />, title: 'Fast by design', text: 'Loads only what you use. A virtualized grid keeps big sheets responsive.' },
  { icon: <Lock size={20} />, title: 'Hardened security', text: 'Strict content security policy, sanitized HTML and a sandboxed viewer.' },
];

export default function Landing() {
  const { saveDoc } = useStore();
  const start = async (id: string) => { const doc = TEMPLATES.find(t => t.id === id)!.create(); if (await saveDoc(doc)) navigate(`/app/${doc.type === 'document' ? 'doc' : 'sheet'}/${doc.id}`); };
  return (
    <>
      <section className="hero">
        <div className="hero-inner">
          <div className="hero-copy">
            <span className="eyebrow-pill"><ShieldCheck size={14} /> Private by design · Free · No sign-up</span>
            <h1>Your documents and spreadsheets, <em>kept on your device.</em></h1>
            <p className="lede">SamosaOffice is a fast, familiar office suite that runs entirely in your browser. Write documents, build spreadsheets with real formulas and preview any file. Nothing is uploaded.</p>
            <div className="hero-ctas">
              <button className="btn btn-accent btn-lg" onClick={() => void start('blank-doc')}>Start a document <ArrowRight size={18} /></button>
              <button className="btn btn-ghost btn-lg" onClick={() => void start('blank-sheet')}>New spreadsheet</button>
            </div>
            <ul className="hero-trust">
              <li><UserX size={16} /> No account needed</li>
              <li><ShieldCheck size={16} /> Files never uploaded</li>
              <li><WifiOff size={16} /> Works offline</li>
            </ul>
          </div>
          <div className="hero-visual">
            <img src={`${import.meta.env.BASE_URL}images/samosaoffice-hero.webp`} width={1600} height={1067} alt="SamosaOffice document, spreadsheet and viewer windows with a privacy lock" decoding="async" />
          </div>
        </div>
      </section>

      <section className="apps" aria-label="Apps">
        <div className="section-inner apps-grid">
          <article className="app-card">
            <span className="app-icon doc"><FileText size={22} /></span>
            <h3>Docs</h3>
            <p>A clean, Google Docs–style editor with the Word features you rely on.</p>
            <ul>{['Styles, fonts, colors & highlights', 'Tables, images, checklists & links', 'Page setup, columns & page breaks', 'Outline, table of contents & word count', 'Export to .docx, PDF, HTML, Markdown'].map(t => <li key={t}><Check size={15} />{t}</li>)}</ul>
            <button className="link-btn" onClick={() => void start('blank-doc')}>Open Docs <ArrowRight size={15} /></button>
          </article>
          <article className="app-card">
            <span className="app-icon sheet"><FileSpreadsheet size={22} /></span>
            <h3>Sheets</h3>
            <p>A responsive grid with Excel-grade formulas and data tools.</p>
            <ul>{['70+ functions & cross-sheet references', 'Number, currency, percent & date formats', 'Sort, filter, freeze & resize columns', 'Charts, heatmaps & duplicate finder', 'Import & export .xlsx and CSV'].map(t => <li key={t}><Check size={15} />{t}</li>)}</ul>
            <button className="link-btn" onClick={() => void start('blank-sheet')}>Open Sheets <ArrowRight size={15} /></button>
          </article>
          <article className="app-card">
            <span className="app-icon view"><Eye size={22} /></span>
            <h3>Viewer</h3>
            <p>Preview almost any file instantly in a secure, script-free sandbox.</p>
            <ul>{['PDF, Word, Excel & CSV', 'Markdown, HTML, JSON & code', 'Images with zoom & rotate', 'Video and audio playback', 'One click to edit a copy'].map(t => <li key={t}><Check size={15} />{t}</li>)}</ul>
            <button className="link-btn" onClick={() => navigate('/app/viewer')}>Open Viewer <ArrowRight size={15} /></button>
          </article>
        </div>
      </section>

      <section className="lens-show" id="lens">
        <div className="section-inner lens-show-grid">
          <div>
            <span className="eyebrow-pill dark"><Sparkles size={14} /> Signature feature</span>
            <h2>Meet <em>Samosa Lens</em>, an on-device analyst for your work.</h2>
            <p>Lens reads along as you write and helps you improve the document. It gives you a live clarity score, readability grade, tone, key topics and style warnings, and it writes summaries. In spreadsheets, Data Lens profiles every column and builds charts. All of it runs on your device, with no AI service and no uploads.</p>
            <ul className="lens-points">
              <li><b>Clarity score</b> combines readability, sentence length, passive voice and filler words.</li>
              <li><b>Instant summary</b> picks your most representative sentences and adds them in one click.</li>
              <li><b>Smart actions</b> build a table of contents and clean up spacing automatically.</li>
              <li><b>Data Lens</b> shows column types, ranges, top values, heatmaps and duplicates.</li>
            </ul>
            <button className="btn btn-accent btn-lg" onClick={() => void start('report')}>Try Lens on a sample report <ArrowRight size={18} /></button>
          </div>
          <div className="lens-mock" aria-hidden="true">
            <div className="lm-head"><Sparkles size={15} /> Samosa Lens <span>On-device</span></div>
            <div className="lm-hero">
              <svg width="96" height="96" viewBox="0 0 84 84"><circle cx="42" cy="42" r="34" fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="7" /><circle cx="42" cy="42" r="34" fill="none" stroke="#3ccf91" strokeWidth="7" strokeLinecap="round" strokeDasharray="213.6" strokeDashoffset="38" transform="rotate(-90 42 42)" /></svg>
              <div className="lm-score"><strong>82</strong><span>Clarity</span></div>
              <dl><dt>Readability</dt><dd>Easy</dd><dt>Tone</dt><dd className="pos">Positive</dd><dt>Reading</dt><dd>4 min</dd></dl>
            </div>
            <div className="lm-chips"><span>roadmap <i>6</i></span><span>retention <i>4</i></span><span>launch <i>3</i></span><span>partners <i>2</i></span></div>
            <div className="lm-summary"><b>Summary</b><p>Onboarding shipped ahead of schedule and support response time fell by 32%. Next quarter focuses on the roadmap and hiring.</p></div>
          </div>
        </div>
      </section>

      <section className="features" id="features">
        <div className="section-inner">
          <div className="section-head">
            <h2>Everything you need. Nothing you don’t.</h2>
            <p>Familiar menus and shortcuts, polished details, and features that work.</p>
          </div>
          <div className="feature-grid">{FEATURES.map(f => <article key={f.title} className="feature"><span className="feature-icon">{f.icon}</span><h3>{f.title}</h3><p>{f.text}</p></article>)}</div>
        </div>
      </section>

      <section className="privacy">
        <div className="section-inner privacy-grid">
          <div>
            <h2>Private and secure by design</h2>
            <p>Most online editors send your work to a server. SamosaOffice works without one. Your files are stored in your browser’s own database, and you choose when to download, back up or delete them.</p>
            <button className="btn btn-ghost" onClick={() => go('/guide')}>Read how it works</button>
          </div>
          <ul className="privacy-list">
            {['No servers, accounts or cloud processing', 'No analytics, cookies, trackers or ads', 'A strict security policy blocks third-party scripts', 'Pasted and imported HTML is sanitized', 'Viewer previews run in a script-free sandbox', 'CSV exports are protected against formula injection'].map(t => <li key={t}><ShieldCheck size={17} />{t}</li>)}
          </ul>
        </div>
      </section>

      <section className="cta-band">
        <div className="section-inner cta-inner">
          <h2>Start writing in seconds.</h2>
          <p>No downloads, no sign-up. Just open the app and start.</p>
          <div className="hero-ctas center"><button className="btn btn-accent btn-lg" onClick={() => navigate('/app')}>Open SamosaOffice <ArrowRight size={18} /></button><button className="btn btn-ghost btn-lg on-dark" onClick={() => go('/guide')}>Read the user guide</button></div>
        </div>
      </section>
    </>
  );
}
