import { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { navigate } from '../app/router';

const SECTIONS = [
  { id: 'start', title: 'Getting started' },
  { id: 'home', title: 'Workspace home' },
  { id: 'docs', title: 'Documents' },
  { id: 'sheets', title: 'Spreadsheets' },
  { id: 'formulas', title: 'Formula reference' },
  { id: 'viewer', title: 'Document viewer' },
  { id: 'lens', title: 'Samosa Lens' },
  { id: 'shortcuts', title: 'Shortcuts & palette' },
  { id: 'settings', title: 'Settings' },
  { id: 'saving', title: 'Saving & backups' },
  { id: 'privacy', title: 'Privacy & security' },
  { id: 'troubleshooting', title: 'Troubleshooting' },
];

const FORMULAS: [string, string, string][] = [
  ['Math', 'SUM, AVERAGE, MIN, MAX, PRODUCT, ROUND, ROUNDUP, ROUNDDOWN, INT, TRUNC, ABS, SQRT, POWER, MOD, EXP, LN, LOG, LOG10, CEILING, FLOOR, SIGN, PI, RAND, RANDBETWEEN, SUMPRODUCT', '=ROUND(AVERAGE(B2:B10), 2)'],
  ['Statistics', 'COUNT, COUNTA, COUNTBLANK, MEDIAN, MODE, STDEV, VAR, LARGE, SMALL', '=LARGE(C2:C50, 3)'],
  ['Conditional', 'IF, IFS, IFERROR, IFNA, SWITCH, CHOOSE, SUMIF, COUNTIF, AVERAGEIF', '=SUMIF(A2:A20, "Food", B2:B20)'],
  ['Logic', 'AND, OR, NOT, XOR, ISBLANK, ISNUMBER, ISTEXT, ISERROR, TRUE, FALSE', '=IF(AND(B2>0, C2="Paid"), "OK", "Check")'],
  ['Lookup', 'VLOOKUP, HLOOKUP, XLOOKUP, INDEX, MATCH, ROWS, COLUMNS', '=XLOOKUP(E2, A2:A99, C2:C99, "Not found")'],
  ['Text', 'CONCAT, CONCATENATE, TEXTJOIN, LEN, UPPER, LOWER, PROPER, TRIM, LEFT, RIGHT, MID, REPT, SUBSTITUTE, FIND, SEARCH, VALUE, TEXT', '=TEXTJOIN(", ", TRUE, A2:A6)'],
  ['Date', 'TODAY, NOW, DATE, YEAR, MONTH, DAY, WEEKDAY, DAYS', '=DAYS(TODAY(), B2)'],
  ['Finance', 'PMT', '=PMT(0.05/12, 60, 25000)'],
];

const SHORTCUTS: [string, string][] = [
  ['Ctrl / ⌘ + K', 'Command palette: search actions and files'], ['Ctrl + S', 'Save now'], ['Ctrl + P', 'Print or save as PDF'], ['Ctrl + Z / Y', 'Undo / redo'],
  ['Ctrl + B / I / U', 'Bold, italic, underline'], ['Ctrl + Shift + X', 'Strikethrough (documents)'], ['Ctrl + F', 'Find'], ['Ctrl + H', 'Find and replace (documents)'],
  ['Ctrl + Shift + C', 'Word count'], ['Ctrl + \\', 'Clear formatting'], ['Ctrl + /', 'Show shortcuts'], ['Tab / Shift + Tab', 'Indent lists, move between table cells'],
  ['Arrows / Shift + Arrows', 'Move or extend the cell selection'], ['Enter / F2', 'Edit the current cell'], ['Esc', 'Cancel cell editing'], ['Delete', 'Clear selected cells'],
];

export default function Guide() {
  const [active, setActive] = useState('start');
  useEffect(() => {
    const obs = new IntersectionObserver(entries => { entries.forEach(e => { if (e.isIntersecting) setActive(e.target.id); }); }, { rootMargin: '-20% 0px -70% 0px' });
    SECTIONS.forEach(s => { const el = document.getElementById(s.id); if (el) obs.observe(el); });
    return () => obs.disconnect();
  }, []);
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return (
    <div className="doc-page">
      <header className="doc-page-head">
        <span className="eyebrow-pill"><BookOpen size={14} /> User manual</span>
        <h1>SamosaOffice guide</h1>
        <p>Everything you need to know, from your first document to advanced formulas. Takes about 8 minutes to read.</p>
      </header>
      <div className="guide-layout">
        <nav className="guide-toc" aria-label="Guide contents">
          <h4>On this page</h4>
          {SECTIONS.map(s => <button key={s.id} className={active === s.id ? 'on' : ''} onClick={() => jump(s.id)}>{s.title}</button>)}
        </nav>
        <article className="prose">
          <section id="start">
            <h2>1. Getting started</h2>
            <p>SamosaOffice runs entirely in your web browser. There is nothing to install and no account to create.</p>
            <ol>
              <li>Click <b>Open app</b> at the top of any page to go to your workspace.</li>
              <li>Choose a template, such as a <b>Blank document</b> or <b>Monthly budget</b>, or click <b>Open file</b> to import something you already have.</li>
              <li>Start typing. Your work <b>saves automatically</b> to this browser; the status next to the title shows when it was last saved.</li>
              <li>Use <b>File → Download</b> to export a copy as Word, Excel, PDF or another format.</li>
            </ol>
            <div className="callout">Tip: install SamosaOffice as an app from your browser’s address bar (“Install app”) to open it in its own window and use it offline.</div>
          </section>
          <section id="home">
            <h2>2. Workspace home</h2>
            <p>The home screen lists templates at the top and your recent files below.</p>
            <ul>
              <li><b>Search</b> by file name or document text. Press <kbd>/</kbd> to jump to the search box.</li>
              <li><b>Filter</b> by documents or spreadsheets, sort by date or name, and switch between list and grid views.</li>
              <li>Use the <b>⋮</b> menu on a file to rename it, make a copy, download it or delete it.</li>
              <li><b>Drag and drop</b> files anywhere on the page to import them (.docx, .xlsx, .csv, .md, .html, .txt, .pdf and more).</li>
            </ul>
          </section>
          <section id="docs">
            <h2>3. Documents</h2>
            <p>The document editor works like Google Docs. There are menus at the top, one formatting toolbar, and your page in the center.</p>
            <h3>Formatting text</h3>
            <ul>
              <li>Choose a paragraph style (<b>Normal text, Heading 1–4, Quote, Code</b>) from the style list.</li>
              <li>Change the font and size with the <b>−</b> and <b>+</b> buttons, and apply bold, italic, underline, text color and highlight.</li>
              <li>Use <b>Format</b> for strikethrough, superscript, subscript, changing case, two-column layout and clearing formatting.</li>
              <li>Align text left, center, right or justified, set line spacing, and create bulleted, numbered or checklist lists.</li>
            </ul>
            <h3>Inserting content</h3>
            <ul>
              <li><b>Tables:</b> choose the size from the grid picker. With the cursor in a table, open <b>Format</b> to add or delete rows and columns. Press <kbd>Tab</kbd> to move between cells.</li>
              <li><b>Images:</b> insert, paste or drag them in. Click an image to set its width (25–100%), wrap text around it or remove it. Large images are resized automatically to keep files small.</li>
              <li><b>Links</b>, horizontal lines, page breaks, the date and time, and special characters are in the <b>Insert</b> menu.</li>
              <li><b>Table of contents:</b> choose <b>Insert → Table of contents</b> to build one from your headings.</li>
            </ul>
            <h3>Page layout &amp; printing</h3>
            <p>Open <b>File → Page setup</b> to choose A4, Letter or Legal paper, portrait or landscape orientation, margins and columns. <b>File → Print</b> (or <kbd>Ctrl</kbd>+<kbd>P</kbd>) prints only the page. Choose “Save as PDF” in the print dialog to create a PDF.</p>
            <h3>Reviewing</h3>
            <p><b>Find and replace</b> highlights every match and supports match case and whole word options. <b>Tools</b> has word count, spell check, read aloud and Samosa Lens. <b>View</b> has the outline, focus mode, zoom and full screen.</p>
          </section>
          <section id="sheets">
            <h2>4. Spreadsheets</h2>
            <ul>
              <li><b>Select</b> cells by clicking, dragging, or holding <kbd>Shift</kbd> while you click. Click a column letter or row number to select the whole column or row.</li>
              <li><b>Edit</b> by typing, double-clicking, pressing <kbd>Enter</kbd> or <kbd>F2</kbd>, or using the formula bar. <kbd>Enter</kbd> saves and moves down, <kbd>Tab</kbd> moves right and <kbd>Esc</kbd> cancels.</li>
              <li><b>Formulas</b> start with <code>=</code>. While typing a formula, click another cell to insert its reference. Reference other sheets with <code>Sheet2!A1</code>.</li>
              <li><b>Formatting:</b> use currency, percent, decimal places, number formats, bold, italic, colors, fill, alignment and wrap text.</li>
              <li><b>Data tools:</b> sort A→Z or Z→A, add filters to columns, remove duplicate rows, trim whitespace and freeze the header row or first column.</li>
              <li><b>Rows and columns:</b> insert or delete them from the Insert and Data menus. Formulas update automatically. Drag a column edge to resize it, or double-click it to fit the content.</li>
              <li><b>Sheets:</b> click <b>+</b> to add a sheet, double-click a tab to rename it, and use the tab’s arrow to duplicate, move or delete it.</li>
              <li><b>Charts:</b> select a range with labels in the first column, then choose <b>Insert → Chart</b>. Pick bar, line, area or pie, and download it as PNG or SVG.</li>
              <li><b>Copy and paste</b> works with Excel and Google Sheets. The status bar shows the sum, average and count of your selection.</li>
            </ul>
          </section>
          <section id="formulas">
            <h2>5. Formula reference</h2>
            <p>Errors appear as <code>#DIV/0!</code>, <code>#VALUE!</code>, <code>#REF!</code>, <code>#NAME?</code>, <code>#N/A</code>, <code>#NUM!</code> or <code>#CIRC!</code> (circular reference). Hover over an error cell to see what it means.</p>
            <div className="table-wrap">
              <table className="ref-table"><thead><tr><th>Category</th><th>Functions</th><th>Example</th></tr></thead>
                <tbody>{FORMULAS.map(([c, f, e]) => <tr key={c}><td><b>{c}</b></td><td>{f}</td><td><code>{e}</code></td></tr>)}</tbody></table>
            </div>
            <p>Operators: <code>+ − * / ^ %</code>, <code>&amp;</code> joins text, and comparisons use <code>= &lt;&gt; &lt; &gt; &lt;= &gt;=</code>. Criteria such as <code>"&gt;100"</code> and the wildcards <code>*</code> and <code>?</code> work in SUMIF and COUNTIF.</p>
          </section>
          <section id="viewer">
            <h2>6. Document viewer</h2>
            <p>Open <b>Viewer</b> from the workspace and drop in one or more files. Each file opens in its own tab.</p>
            <ul>
              <li><b>PDF</b> files use your browser’s built-in reader. <b>Word, Markdown and HTML</b> files are shown as formatted pages.</li>
              <li><b>Excel and CSV</b> files appear as tables with sheet tabs. <b>Code, JSON and text</b> files appear with line numbers.</li>
              <li><b>Images</b> can be zoomed and rotated, and <b>video and audio</b> files play directly.</li>
              <li>The details panel shows file size and type, plus word count and reading time for text.</li>
              <li>Click <b>Edit a copy</b> to turn a supported file into an editable SamosaOffice document or spreadsheet.</li>
            </ul>
          </section>
          <section id="lens">
            <h2>7. Samosa Lens</h2>
            <p>Lens is a built-in analysis panel. Open it with the <b>✦</b> button in any editor. It runs entirely on your device.</p>
            <ul>
              <li><b>Clarity score (0–100)</b> combines the Flesch readability score, average sentence length, long sentences, passive voice and adverbs.</li>
              <li><b>Tone</b> estimates whether your writing reads as positive, neutral or critical.</li>
              <li><b>Key topics</b> lists your most frequent meaningful words. Click one to find it in the document.</li>
              <li><b>Instant summary</b> picks the most representative sentences. Insert them at the top of the document or copy them.</li>
              <li><b>Outline</b> lets you jump to any heading. <b>Smart actions</b> build a table of contents or clean up spacing.</li>
              <li><b>Data Lens</b> (in spreadsheets) shows live statistics for your selection, a profile of each column, one-click charts, color scales and a duplicate finder.</li>
            </ul>
          </section>
          <section id="shortcuts">
            <h2>8. Shortcuts &amp; command palette</h2>
            <p>Press <kbd>Ctrl</kbd>+<kbd>K</kbd> (<kbd>⌘</kbd>+<kbd>K</kbd> on Mac) anywhere to search commands, templates and your files. Use the arrow keys to choose and <kbd>Enter</kbd> to run.</p>
            <div className="shortcut-grid">{SHORTCUTS.map(([k, d]) => <div key={k}><kbd>{k}</kbd><span>{d}</span></div>)}</div>
          </section>
          <section id="settings">
            <h2>9. Settings</h2>
            <p>Open <b>Settings</b> from the workspace top bar. You can choose the theme, accent color, density and reduced motion. You can also set the default font and text size, autosave timing, spell check, whether Lens opens automatically, the spreadsheet currency and gridlines, and whether to confirm before deleting.</p>
          </section>
          <section id="saving">
            <h2>10. Saving &amp; backups</h2>
            <p>Files are saved to your browser’s built-in database (IndexedDB) on this device. They don’t sync between browsers or devices.</p>
            <ul>
              <li>Download important files regularly with <b>File → Download</b>.</li>
              <li>Use <b>Settings → Data &amp; privacy → Backup</b> to save every file in one JSON file, and <b>Restore</b> to load it in any browser.</li>
              <li>Click <b>Request persistent storage</b> so the browser doesn’t clear your files when space runs low.</li>
              <li>Clearing your browser’s site data or using private browsing mode removes saved files.</li>
            </ul>
          </section>
          <section id="privacy">
            <h2>11. Privacy &amp; security</h2>
            <ul>
              <li>No servers, accounts, analytics, cookies, advertising or third-party scripts.</li>
              <li>A strict content security policy only lets the app load its own code.</li>
              <li>Pasted, imported and restored HTML is checked against an allowlist, so scripts, event handlers and unsafe links are removed.</li>
              <li>Viewer previews run in a sandbox with scripts disabled.</li>
              <li>CSV exports guard against formula injection, and all links open with <code>noopener</code>.</li>
            </ul>
          </section>
          <section id="troubleshooting">
            <h2>12. Troubleshooting</h2>
            <dl className="trouble">
              <dt>“Could not save”</dt><dd>Your browser may be in private mode or out of space. Download your file, free up space, or request persistent storage in Settings.</dd>
              <dt>A DOCX looks different</dt><dd>Text, headings, lists, tables, bold, italic, underline, colors and alignment are imported. Complex layouts, comments and embedded objects are simplified.</dd>
              <dt>PDF text didn’t import</dt><dd>Scanned or compressed PDFs have no extractable text. Use the Viewer to read them.</dd>
              <dt>Paste from the Edit menu doesn’t work</dt><dd>Browsers only allow pasting with <kbd>Ctrl</kbd>+<kbd>V</kbd> / <kbd>⌘</kbd>+<kbd>V</kbd>, for your security.</dd>
              <dt>My files are missing</dt><dd>Files are stored per browser and per device. Check you’re using the same browser, or restore from a backup.</dd>
            </dl>
            <p>Still stuck? <button className="inline-link" onClick={() => navigate('/contact')}>Contact the developer</button> or read the <button className="inline-link" onClick={() => navigate('/faq')}>FAQ</button>.</p>
          </section>
        </article>
      </div>
    </div>
  );
}
