import { useMemo, useState } from 'react';
import { ChevronDown, HelpCircle, Search } from 'lucide-react';
import { navigate } from '../app/router';

const FAQ: [string, string][] = [
  ['Is SamosaOffice really free?', 'Yes. There are no plans, trials, ads or limits. It is open source under the MIT license.'],
  ['Do I need an account?', 'No. Open the app and start working. There is nothing to sign up for.'],
  ['Where are my files stored?', 'In your browser’s private database (IndexedDB) on this device. They are never uploaded to a server.'],
  ['Can I use it offline?', 'Yes. After your first visit, the app is cached so it can open without internet. Install it from your browser for the best offline experience.'],
  ['Can I open and save Microsoft Word and Excel files?', 'Yes. Import and export .docx and .xlsx files. Text, headings, lists, tables and basic formatting carry over. In spreadsheets, values, formulas, sheet names, column widths and bold text are kept.'],
  ['How do I make a PDF?', 'Open File → Download PDF (or press Ctrl+P) and choose “Save as PDF” as the printer. Only the page is printed, without the app’s toolbars.'],
  ['Which spreadsheet formulas are supported?', 'More than 70, including SUM, AVERAGE, IF, IFS, IFERROR, SUMIF, COUNTIF, VLOOKUP, XLOOKUP, INDEX, MATCH, ROUND, TEXTJOIN, TODAY and PMT. See the formula reference in the user guide for the full list.'],
  ['What is Samosa Lens?', 'A built-in analysis panel. It scores clarity and readability, estimates tone, finds key topics and long sentences, and writes summaries. In spreadsheets it profiles your data. Everything runs on your device.'],
  ['Does Lens use AI or send my text anywhere?', 'No. Lens uses fast statistical methods that run locally in your browser. No text is sent anywhere.'],
  ['Can I collaborate with others in real time?', 'Not yet. Real-time collaboration would need a server, which conflicts with the privacy-first design. You can share a file by downloading and sending it.'],
  ['How do I move my files to another computer?', 'Go to Settings → Data & privacy → Backup to download everything as one file, then use Restore on the other computer.'],
  ['Will clearing my browser data delete my files?', 'Yes. Clearing site data or using private browsing removes saved files. Keep backups, and request persistent storage in Settings.'],
  ['Which file types can the viewer open?', 'PDF, DOCX, XLSX, CSV, TSV, Markdown, HTML, TXT, JSON, many code formats, images (PNG, JPG, GIF, WebP), video and audio.'],
  ['Is it safe to open files from others?', 'Previews run in a sandbox with scripts disabled, and imported HTML is cleaned before it is shown or edited.'],
  ['Which browsers are supported?', 'Recent versions of Chrome, Edge, Firefox and Safari on desktop and mobile. Chrome and Edge give the best experience.'],
];

export default function Faq() {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<number | null>(0);
  const items = useMemo(() => FAQ.map((f, i) => ({ f, i })).filter(({ f }) => !q || (f[0] + f[1]).toLowerCase().includes(q.toLowerCase())), [q]);
  return (
    <div className="doc-page narrow">
      <header className="doc-page-head">
        <span className="eyebrow-pill"><HelpCircle size={14} /> Help center</span>
        <h1>Frequently asked questions</h1>
        <p>Quick answers about privacy, files, formulas and features.</p>
        <label className="faq-search"><Search size={17} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search questions" aria-label="Search questions" /></label>
      </header>
      <div className="faq-list">
        {items.map(({ f: [question, answer], i }) => (
          <div key={i} className={`faq-item ${open === i ? 'open' : ''}`}>
            <button aria-expanded={open === i} onClick={() => setOpen(o => (o === i ? null : i))}><span>{question}</span><ChevronDown size={18} /></button>
            <div className="faq-answer" hidden={open !== i}><p>{answer}</p></div>
          </div>
        ))}
        {!items.length && <p className="muted center">No questions match. <button className="inline-link" onClick={() => navigate('/contact')}>Ask the developer</button>.</p>}
      </div>
      <div className="faq-more"><p>Didn’t find your answer?</p><div className="row-gap center"><button className="btn btn-ghost" onClick={() => navigate('/guide')}>Read the user guide</button><button className="btn btn-accent" onClick={() => navigate('/contact')}>Contact us</button></div></div>
    </div>
  );
}
