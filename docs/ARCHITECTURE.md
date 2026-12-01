# Architecture

This document explains how SamosaOffice is put together: the runtime model, the
route and state layers, the two editors, the document converters, the viewer,
the sanitizer, the offline shell and the security boundaries.

The short version: **a single React SPA, two local editors, no backend.**

---

## 1. Design constraints

| Constraint | Consequence |
|---|---|
| No backend | Files are stored in IndexedDB; there is no upload, sync or share link |
| No account | Workspace opens directly at `#/app` |
| Local-first | Every feature must work offline after the first load |
| Static hosting | Hash routing, relative base path, no server rewrites |
| Privacy | No analytics, no third-party requests, scripts disabled in previews |
| Honest scope | DOCX/XLSX support is a documented subset, not a claim of fidelity |
| Single bundle family | Shared design system, shared store, shared command palette |

---

## 2. Entry point and routes

`index.html` loads `public/theme-init.js` before the module bundle. That plain
script reads `samosa-settings-v2` (and the legacy `samosa-office-theme` key) and
adds `.dark` to `<html>` before first paint, preventing a theme flash.

`src/main.tsx` mounts React in `StrictMode` and registers the service worker in
production only:

```ts
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined);
  });
}
```

`src/App.tsx` wraps everything in `AppProvider` and renders `<Routes />`,
`<CommandPalette />` and `<Toasts />`.

`src/app/router.ts` is a deliberately small hash router:

| Function | Behaviour |
|---|---|
| `currentPath()` | Reads `location.hash`, normalizes to `/…` |
| `navigate(path)` | Sets `location.hash` when the path differs |
| `useRoute()` | Subscribes to `hashchange` and returns the path |

| Route | Component | Loading |
|---|---|---|
| `#/` | `site/Landing` | eager |
| `#/guide` | `site/Guide` | lazy |
| `#/faq` | `site/Faq` | lazy |
| `#/contact` | `site/Contact` | lazy |
| `#/app` | `workspace/Dashboard` | via lazy `Workspace` |
| `#/app/doc/:id` | `workspace/doc/DocEditor` | lazy |
| `#/app/sheet/:id` | `workspace/sheet/SheetEditor` | lazy |
| `#/app/viewer` | `workspace/viewer/Viewer` | lazy |
| `#/app/settings` | `workspace/SettingsPage` | lazy |

The route table also sets `document.title` and scrolls to the top on navigation.
Unknown routes render a not-found card inside the site layout.

---

## 3. State and services

### `AppProvider` (`src/app/store.tsx`)

A single React context holds:

| Field | Type | Purpose |
|---|---|---|
| `settings` | `Settings` | Theme, accent, density, editor defaults |
| `docs` | `AnyDocument[]` | All local files, newest first |
| `docsLoaded` | `boolean` | Distinguishes "empty" from "still opening IndexedDB" |
| `saveDoc` | `(doc) => Promise<boolean>` | Write and prepend/update in memory |
| `removeDoc` | `(id) => Promise<void>` | Delete one document |
| `clearDocs` | `() => Promise<void>` | Wipe the store |
| `refreshDocs` | `() => Promise<void>` | Re-read after restore |
| `toast` / `toasts` / `dismissToast` | UI feedback | Max four visible, auto-dismiss |
| `commands` / `setScopedCommands` | Palette registry | Commands registered by mounted editors |
| `paletteOpen` / `setPaletteOpen` | Palette visibility | `Ctrl/Cmd + K` |

Settings are loaded synchronously from `localStorage`, applied to
`document.documentElement` (`dark`, `compact`, `reduce-motion`, `--accent`,
`--accent-strong`, theme-color meta), persisted on every change, and re-applied
when the system color scheme changes in `system` mode.

`useCommands(scope, commands)` is the palette extension point. It stores the
latest commands in a ref, derives a signature from `id + label`, registers
stable wrappers, and removes the scope on unmount. This avoids re-registering on
every render while keeping handlers fresh.

### Storage (`src/lib/storage.ts`)

| Property | Value |
|---|---|
| Database | `samosa-office-db` |
| Version | `1` |
| Object store | `documents` |
| Key path | `id` |
| Indexes | `type`, `updatedAt` |

The module opens the database once and caches the promise. `versionchange`
closes the connection so another tab can upgrade. Every write is one
transaction; documents are stored whole.

Public operations: `saveDocument`, `getDocument`, `getAllDocuments` (sorted by
`updatedAt` descending), `deleteDocument`, `clearAllDocuments`,
`storageEstimate` (`navigator.storage.estimate`) and `requestPersistence`
(`navigator.storage.persist`).

### Settings (`src/lib/settings.ts`)

`Settings` covers theme, accent, density, reduced motion, default font and size,
page size, spell check, autosave toggle and delay, Lens auto-open, currency,
delete confirmation and gridlines. Defaults are merged over parsed storage, and
an unknown accent falls back to saffron.

`ACCENTS` maps six named palettes to CSS colors. `FONT_CHOICES` includes Georgia
and Times New Roman (system), Lora and Open Sans (bundled), and system-ui.

---

## 4. Data model

`src/types.ts` defines:

```ts
type DocumentType = 'document' | 'spreadsheet' | 'presentation' | 'csv';

interface TextDocument {
  id: string; name: string; type: 'document';
  content: string;                 // sanitized HTML
  page?: PageSetup; fontFamily?: string;
  createdAt: number; updatedAt: number;
}

interface SpreadsheetDocument {
  id: string; name: string; type: 'spreadsheet';
  sheets: SpreadsheetSheet[];
  activeSheetId: string;
  createdAt: number; updatedAt: number;
}

interface SpreadsheetSheet {
  id: string; name: string; rows: number; cols: number;
  data: Record<string, SpreadsheetCell>;   // key = "row:col"
  colWidths?: Record<number, number>;
  freezeRow?: boolean; freezeCol?: boolean;
}

interface SpreadsheetCell { value: string; formula?: string; style?: CellStyle; }
```

`presentation` and `csv` are **legacy** shapes kept so documents created by
earlier private builds still load. `normalizeDocument()` upgrades them:

- `csv` → a one-sheet spreadsheet built from headers and rows.
- `presentation` → a document whose slide text becomes headings/paragraphs,
  separated by page breaks.
- Missing page setup → `DEFAULT_PAGE`.
- Sheets with tiny dimensions are raised to at least 50 rows and 12 columns.

`WorkDocument = TextDocument | SpreadsheetDocument` is the type editors accept.

---

## 5. Documents editor

File: `src/workspace/doc/DocEditor.tsx` plus `editorDom.ts`, `FindReplace.tsx`
and `LensPanel.tsx`.

### DOM model

The page is a `contentEditable` `div.doc-content` inside a sized page wrapper.
The editor is **uncontrolled**: `doc.content` is written once per document id,
then the browser owns the DOM. React state tracks the name, page setup, format
state, word counts, outline headings, zoom and panels — not every keystroke.

Commands are issued with `document.execCommand` through a thin `exec()` wrapper.
`saveSelection()` / `restoreSelection()` preserve the caret when a toolbar
popover or modal steals focus.

### Page layout

`PAGE_PX` holds A4, Letter and Legal dimensions at 96 dpi. Margins map to
48/96/144 px. A custom width/height in millimetres is converted at 96 dpi.
Landscape swaps width and height. The canvas watches its width with a
`ResizeObserver` and fits the page until the user picks a zoom level.

`columnCount` implements 1–3 newspaper columns via CSS. A page border class
draws single or double rules.

### Autosave and serialization

- `markDirty()` sets the status and, when autosave is on, restarts a timer with
  `settings.autosaveDelay`.
- `persist()` clears the timer, sanitizes `innerHTML`, builds the next
  `TextDocument`, saves it, and flips the status to **saved** or **unsaved**.
- `beforeunload` and unmount flush a dirty document.
- Page count is estimated from the page height and content height.

### Exports

| Format | Path |
|---|---|
| DOCX | `exportDocx()` in `lib/docx.ts` |
| PDF | Print stylesheet + `window.print()` |
| HTML | Serialized, sanitized HTML with a minimal document shell |
| Markdown | `htmlToMarkdown()` |
| TXT | `htmlToText()` |

The print path clones the page, injects the document font and page CSS, opens a
hidden iframe, waits for fonts, and calls `print()`. App chrome is excluded.

### Find and replace

`findRanges()` walks text nodes with a `TreeWalker`, builds DOM `Range`s for
matches, and wraps them in `<mark class="find-hit">` for highlighting.
Replace-one and replace-all rebuild text nodes and remove the marks. Match case
and whole word are supported.

### Lens panel

`LensPanel` receives the plain text and headings. `analyzeText()` runs inside
`useDeferredValue` + `useMemo`, so typing stays responsive. The panel can jump
to a keyword, insert an extractive summary at the top, generate a table of
contents, insert a summary, or clean up spacing.

---

## 6. Spreadsheet engine

Files: `src/workspace/sheet/SheetEditor.tsx`, `sheetOps.ts`, `Chart.tsx`,
`src/lib/formula.ts`.

### Workbook state

`sheets` is an array of `SpreadsheetSheet`; one is active. `data` is a sparse
map keyed by `"row:col"`, so a 100 × 26 sheet costs only the cells that exist.

Every mutation goes through `update()`:

1. Push the previous workbook onto the undo stack (capped at 80).
2. Clear the redo stack.
3. Apply the transform to the active sheet.
4. Mark the document dirty and schedule autosave.

`updateAll()` does the same for operations that touch several sheets (add,
duplicate, move, delete).

### Virtualization

Row height is 25 px, header height 26 px, row-header width 48 px. On scroll,
the editor computes a start row from `scrollTop` minus a six-row buffer and
renders enough rows to cover the viewport plus fourteen. A frozen header row and
first column are rendered separately. This keeps the DOM small even when the
sheet grows.

Columns can be resized by dragging the header edge; double-click fits the widest
displayed value. Widths are stored per sheet in `colWidths`.

### Selection and editing

`Sel` is an anchor/focus pair; `rectOf()` produces a normalized rectangle.
Shift-click extends the selection. Clicking a column letter or row number
selects the whole line. Keyboard navigation moves the focus, extends with
Shift, and supports Home/End/Page Up/Page Down.

Editing starts on typing, double-click, Enter, F2, or focus on the formula bar.
`Editing.source` distinguishes in-cell edits from formula-bar edits. Enter
commits and moves down, Tab moves right, Esc cancels.

Copy writes TSV (plus a raw formula grid) to the clipboard; paste parses a TSV
grid and can fill a larger selection by repeating the source block. Pasting a
formula grid into the same workbook preserves formulas.

### Formulas

`evaluateFormula()`:

1. Strip the leading `=`.
2. Look up a cached AST by source text (cache capped at 5,000).
3. Tokenize: numbers, strings, booleans, errors, cell refs, sheet-qualified
   refs, ranges, operators, parentheses, commas and function names.
4. Parse with precedence (comparison → concatenation → addition → multiplication
   → exponent → unary → postfix percent → primary).
5. Evaluate with a context that resolves cells through `createCalculator`.

`createCalculator()` builds a sheet-name lookup, a memo map and a `visiting` set.
A repeated visit returns `#CIRC!`. Values are memoized by `sheetId|row:col`.
Errors are `FormulaError` instances carrying a code (`#DIV/0!`, `#VALUE!`,
`#REF!`, `#NAME?`, `#N/A`, `#NUM!`, `#CIRC!`).

The `FUNCTIONS` table has **78** entries. `FUNCTION_NAMES` adds control-flow
functions evaluated separately: `IF`, `IFS`, `IFERROR`, `IFNA`, `SWITCH`,
`CHOOSE` — **84** total. Categories: aggregation and statistics, rounding and
math, logic and information, text, date/time, lookup, and `PMT`.

`formatValue()` converts a scalar to display text using the cell style:
general, number, currency, percent, date or text. Stored values remain raw.

### Structural edits

`sheetOps.ts` implements:

| Operation | Behaviour |
|---|---|
| `setRaw` | Writes raw strings, preserving existing styles |
| `styleRect` | Applies a style patch and prunes empty styles/cells |
| `insertRows` / `deleteRows` | Remap keys and rewrite formulas |
| `insertCols` / `deleteCols` | Remap keys, widths and formulas |
| `sortRows` | Sorts a rectangle by a display value, keeping whole rows |
| `usedBounds` | Finds the last non-empty row and column |
| `parseClipboardGrid` | Splits TSV into a matrix |

`shiftFormula()` uses a regular expression that understands quoted strings,
sheet prefixes, `$` anchors and function-call boundaries. Deleting a referenced
row or column produces `#REF!` instead of a silently wrong reference.

### Charts

`Chart.tsx` renders pure SVG at a fixed 680 × 380 viewBox: axis ticks with a
"nice" step, bars, polylines, area fills and pie slices. It supports multiple
series for bar/line/area, and the UI exports the SVG or rasterizes it to PNG
through a canvas.

### Data tools

- **Sort** uses the display value, treating numbers numerically and text with
  `localeCompare`.
- **Filters** keep the header row and show rows whose displayed cells contain
  every active filter text.
- **Duplicate removal** compares the display values of selected rows.
- **Trim** collapses leading/trailing and repeated whitespace in text cells.
- **Data Lens** profiles columns through `profileColumns()`.

---

## 7. Import and export

### Dispatch

`workspace/importers.ts` maps an extension to a `WorkDocument`:

| Extension | Result |
|---|---|
| `xlsx` | `importXLSX()` → spreadsheet |
| `csv`, `tsv` | `parseCSV()` → sheet with bold header |
| `docx` | `readDocxAsHTML()` → document |
| `pdf` | `readPDFAsHTML()` → document |
| `html`, `htm` | Parsed and sanitized body |
| `md`, `markdown` | `markdownToHTML()` |
| `rtf` | Minimal RTF-to-text, then paragraphs |
| `json`, `xml`, `log`, text types | Escaped text, JSON pretty-printed |

`MAX_IMPORT_BYTES` is 50 MB and applies to every editable import.

### DOCX reader

`readDocxAsHTML()` unzips `word/document.xml` with JSZip and walks the body:

- Paragraph styles map to headings, quotes and code.
- Runs map to `<strong>`, `<em>`, `<u>`, `<s>`, `<sub>`, `<sup>`, colors,
  highlights, fonts and sizes.
- Lists map to `<ul>`/`<ol>`; tables map to `<table>` with header cells.
- Page breaks become `<hr class="page-break">`.
- Embedded images and drawing objects are not imported.

The output is sanitized again before it reaches the editor.

### DOCX writer

`exportDocx()` sanitizes the editor HTML into an off-screen container, walks
block elements, and emits WordprocessingML parts:

- `[Content_Types].xml`, `_rels/.rels`
- `word/document.xml` with paragraphs, runs, lists and tables
- `word/styles.xml` with Normal, Heading 1–3, Quote, List Paragraph and Table
  Grid
- Page size, orientation, margins and optional page borders

The result is a DEFLATE-compressed `.docx` Blob.

### XLSX reader and writer

`importXLSX()` reads `xl/workbook.xml`, relationship targets, shared strings and
each worksheet. It supports inline strings, shared strings, booleans, numbers
and formulas; caps at 50 sheets, 5,000 rows and 200 columns; and raises sheet
dimensions to at least 100 × 26.

`exportXLSX()` writes a minimal OOXML package with inline strings, numeric
cells, boolean/error cells, `<f>` formulas and cached values from the calculator,
a two-font style table (default, bold) and column widths. Numbers are written as
numbers, not text.

### CSV

`parseCSV()` handles quoted fields, escaped quotes and CRLF. `detectDelimiter()`
chooses among comma, tab, semicolon and pipe from the first lines. `toCSV()`
quotes when needed and prefixes formula-leading values with an apostrophe.

### PDF text

`readPDFAsHTML()` scans raw bytes for `BT … ET` text blocks and extracts `Tj`
and `TJ` strings. This is **best-effort**, works only on simple uncompressed
PDFs, and never OCRs. The viewer is the supported path for complex PDFs.

---

## 8. Viewer

`src/workspace/viewer/Viewer.tsx`.

1. `kindOf(file)` classifies by MIME type and extension: `pdf`, `image`,
   `video`, `audio`, `html`, `table`, `text` or `unknown`.
2. `prepare(file)` creates an object URL, enforces the 200 MB cap
   (`MAX_IMPORT_BYTES × 4`), and builds a preview:
   - DOCX → `readDocxAsHTML`
   - Markdown → `markdownToHTML`
   - HTML → `sanitizeHTML`
   - XLSX/CSV/TSV → sheet matrices with formatted values
   - JSON → pretty-printed text
   - text → first 2,000,000 characters
3. HTML previews are placed in an iframe with `sandbox=""` and a `srcDoc` that
   sets `default-src 'none'; img-src data:; style-src 'unsafe-inline'`.
4. PDFs use the browser's viewer through the object URL.
5. Images support 25–400% zoom and 90° rotation.
6. Tables show sheet tabs and at most 2,000 rows; code views show at most
   20,000 lines.
7. The details panel shows size, type, modified date, sheet/row counts and text
   statistics from `analyzeText()`.
8. **Edit a copy** calls `importToDocument()` and navigates to the editor.
9. Object URLs are revoked when a tab closes and when the component unmounts.

At most 20 files are accepted per drop. Errors are stored per item and shown in
place instead of failing the whole batch.

---

## 9. Samosa Lens

`src/lib/lens.ts` is pure and deterministic.

### Text metrics

- **Words**: Unicode letter/number runs, including apostrophes and hyphens.
- **Sentences**: split on `.`, `!`, `?` followed by a capital, digit, quote or
  opening bracket.
- **Syllables**: vowel groups with common silent-`e`/`ed`/`es` adjustments.
- **Flesch reading ease**: `206.835 − 1.015 × words/sentences − 84.6 ×
  syllables/words`, clamped to 0–100.
- **Readability band**: Very easy / Easy / Standard / Difficult / Very
  difficult.
- **Clarity**: 55% readability, minus penalties for average sentence length over
  20 words, long sentences, passive constructions and adverb density.
- **Tone**: positive and negative lexicon counts, normalized to −1…1; labels at
  ±0.2.
- **Keywords**: non-stopword frequencies, top eight.
- **Summary**: sentence scores from keyword frequency plus a first-sentence
  bonus, then original order restored.
- **Style signals**: sentences over 28 words, `be + past participle` patterns,
  and `-ly` adverbs excluding common non-adverbs.

### Column profiles

`profileColumns()` classifies each column as number, text, date, empty or mixed
and returns filled/unique counts, sum/average/min/max for numeric columns, or
the top three values otherwise. The sheet UI uses this for Data Lens.

There is no model download and no network call.

---

## 10. Sanitizer

`src/lib/sanitize.ts` parses HTML in an **inert** document with `DOMParser`, so
nothing executes or loads during cleaning.

- **Allowed tags**: paragraphs, headings, lists, tables, links, images, basic
  inline formatting, figures, sections, labels, checkboxes and a few layout
  elements.
- **Dropped with content**: `script`, `style`, `iframe`, `object`, `embed`,
  `svg`, `math`, `form`, `button`, `input` variants, `link`, `meta`, `base`,
  `title`, `head`.
- **Allowed attributes** are a short allowlist; everything else is removed.
- **Links** must match `https?:`, `mailto:`, `tel:` or `#`, and receive
  `rel="noopener noreferrer"` and `target="_blank"`.
- **Images** must be `data:image/(png|jpeg|gif|webp|bmp);base64,…`.
- **Styles** are filtered property by property; `url()`, `expression`,
  `javascript:`, `@import` and `behavior` are rejected.
- **Comments** are removed.
- Unknown elements are unwrapped rather than deleted, preserving their text.

The same module provides `escapeHTML`, `htmlToText`, `textToHTML`,
`markdownToHTML` and `htmlToMarkdown`.

---

## 11. Security model

| Boundary | Control |
|---|---|
| Network | Strict CSP; no external `connect-src`, `script-src` or `frame-src` |
| Imported HTML | Allowlist sanitizer before DOM insertion and before save |
| Viewer preview | `sandbox=""` iframe + `default-src 'none'` CSP |
| Links | Scheme allowlist, `noopener noreferrer` |
| Images | Data-URL allowlist |
| CSV export | Formula-leading values prefixed with `'` |
| Downloads | Object URLs, revoked after use |
| Office parsing | JSZip in-browser, size caps, escaped XML output |
| Backups | Re-sanitized on restore; shape validated per document |
| Service worker | Same-origin GET only; shell assets only |

`vite.config.js` injects the production CSP as a `<meta http-equiv>` tag at
build time. Development intentionally omits it because Vite needs inline
scripts for hot reload. If you deploy behind a host that supports headers,
prefer a real `Content-Security-Policy` header over the meta tag.

---

## 12. Offline shell

`public/sw.js`:

- Cache name `samosaoffice-v4`.
- Pre-caches `./`, `./index.html`, `./theme-init.js`, `./icon.svg` and
  `./manifest.webmanifest`.
- Navigation requests are **network-first**, falling back to the cached
  `index.html` when offline.
- Same-origin GET assets are **cache-first**, with a network fallback that
  stores successful responses.
- Cross-origin requests are ignored.
- `skipWaiting()` and `clients.claim()` make updates take effect on the next
  load.

`public/manifest.webmanifest` names the app, starts at `./#/app`, uses
standalone display and supplies 192/512 PNG icons plus an SVG.

User documents are never cached by the service worker; they live in IndexedDB.

---

## 13. Performance and memory

| Technique | Where |
|---|---|
| Route-level lazy loading | `App.tsx`, `Workspace.tsx` |
| Manual vendor chunks | `vite.config.js` (`react`, `jszip`) |
| Virtualized grid | `SheetEditor` |
| Memoized formula values | `createCalculator` |
| AST cache (5,000) | `evaluateFormula` |
| Deferred Lens analysis | `useDeferredValue` |
| Debounced autosave | Both editors |
| Capped previews | Viewer (2k rows, 20k lines, 2 MB text) |
| Object URL revocation | Viewer close/unmount |
| Cache-first hashed assets | Service worker |

Known costs: two variable fonts (~727 KB together), the hero image (~53 KB
WebP), React (~139 KB) and JSZip (~95 KB). The fonts are the largest fixed
payload and are the first roadmap item.

---

## 14. Limits

| Limit | Value | Reason |
|---|---:|---|
| Editable import | 50 MB | Browser memory and IndexedDB write size |
| Viewer file | 200 MB | Object URL and decode limits |
| Viewer batch | 20 files | Memory and tab usability |
| Spreadsheet rows/columns | 100 × 26 default, 200 columns cap | Rendering and formula cost |
| Undo history | 80 workbook snapshots | Memory |
| XLSX sheets imported | 50 | Parse time |
| Viewer table rows | 2,000 | DOM size |
| Viewer code lines | 20,000 | DOM size |
| Formula cache | 5,000 ASTs | Memory |

---

## 15. Testing strategy

There is no automated test suite in 2.0.0. CI guarantees that the project
installs, typechecks in strict mode and builds. Manual verification covers:

- create/edit/save/reload for both editors;
- DOCX and XLSX round-trips opened in Word/Excel/LibreOffice;
- formula correctness, including cross-sheet refs, `$` anchors and cycles;
- import of malformed or oversized files;
- sanitizer behavior with script, event-handler and `javascript:` payloads;
- viewer sandbox, PDF, image, media and code previews;
- backup, wipe and restore;
- offline reload and narrow-screen layout.

Adding browser tests is on the roadmap. See [CONTRIBUTING.md](../CONTRIBUTING.md)
for the manual smoke list.
