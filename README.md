<div align="center">

<img src="docs/images/logo.png" width="112" alt="SamosaOffice logo">

# SamosaOffice

**A private, Google Docs–style office suite that runs entirely in your browser.**

[![Live app](https://img.shields.io/badge/live-samosaoffice.vercel.app-e8731a?style=flat-square)](https://samosaoffice.vercel.app)
[![Release](https://img.shields.io/github/v/release/sanjay102432/samosa-office?style=flat-square&color=e8731a&label=release)](https://github.com/sanjay102432/samosa-office/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/sanjay102432/samosa-office/ci.yml?style=flat-square&label=build)](https://github.com/sanjay102432/samosa-office/actions)
[![License](https://img.shields.io/github/license/sanjay102432/samosa-office?style=flat-square)](LICENSE)
[![React](https://img.shields.io/badge/React-18-61dafb?style=flat-square&logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vite](https://img.shields.io/badge/Vite-6-646cff?style=flat-square&logo=vite&logoColor=white)](https://vite.dev)
[![Uploads](https://img.shields.io/badge/uploads-0-2ea44f?style=flat-square)](#privacy-and-permissions)

**[Live app](https://samosaoffice.vercel.app)** · [Features](#features) · [How it works](#how-it-works) · [Architecture](#architecture) · [Comparison](#how-it-compares) · [Build](#build-from-source) · [FAQ](#faq-and-limitations)

</div>

![SamosaOffice banner](docs/images/banner.svg)

> [!NOTE]
> **SamosaOffice is browser-only.** Documents and spreadsheets are stored in
> IndexedDB on your device. Nothing is uploaded, there is no account, and there
> is no analytics or tracking.

> [!TIP]
> Try it now: **https://samosaoffice.vercel.app** — open a template or drop in a
> `.docx`, `.xlsx`, `.csv`, `.md` or `.pdf`, then keep working offline.

---

## Table of contents

<details open>
<summary><b>Open the map</b></summary>

- [Quick facts](#quick-facts)
- [What SamosaOffice is — and isn't](#what-samosaoffice-is--and-isnt)
- [Screenshots](#screenshots)
- [Features](#features)
  - [Documents](#documents)
  - [Spreadsheets](#spreadsheets)
  - [Document viewer](#document-viewer)
  - [Samosa Lens](#samosa-lens)
  - [Workspace and settings](#workspace-and-settings)
  - [Privacy and PWA](#privacy-and-pwa)
- [How it works](#how-it-works)
  - [Storage model](#storage-model)
  - [Documents pipeline](#documents-pipeline)
  - [Spreadsheet engine](#spreadsheet-engine)
  - [Import and export](#import-and-export)
  - [Viewer sandbox](#viewer-sandbox)
- [Architecture](#architecture)
- [Component map](#component-map)
- [File structure](#file-structure)
- [UML](#uml)
- [How it compares](#how-it-compares)
  - [Where SamosaOffice wins](#where-samosaoffice-wins)
  - [Where SamosaOffice loses](#where-samosaoffice-loses)
  - [Choose by need](#choose-by-need)
- [Privacy and permissions](#privacy-and-permissions)
- [Install and use](#install-and-use)
- [Build from source](#build-from-source)
- [Deploy](#deploy)
- [Performance notes](#performance-notes)
- [FAQ and limitations](#faq-and-limitations)
- [Roadmap](#roadmap)
- [Documentation](#documentation)
- [Credits](#credits)
- [License](#license)

</details>

---

## Quick facts

| | |
|---|---|
| **Live app** | **https://samosaoffice.vercel.app** |
| **Version** | `2.0.0` |
| **Stack** | React 18 · TypeScript 5 · Vite 6 · Tailwind CSS 4 |
| **Apps** | Docs · Sheets · Document Viewer · Samosa Lens |
| **Storage** | **IndexedDB** (`samosa-office-db`) plus `localStorage` for settings |
| **Processing** | **100% in the browser** — no server, no upload |
| **Editable import limit** | 50 MB per file |
| **Viewer limit** | 200 MB per file, up to 20 files at once |
| **Spreadsheet functions** | 84 (78 worksheet functions + 6 control-flow functions) |
| **Export** | DOCX, PDF (print), HTML, Markdown, TXT, XLSX, CSV, TSV, PNG/SVG charts |
| **Accounts / uploads / analytics** | **none** |
| **License** | MIT |

The repository is named `samosa-office`; the product and website are called
**SamosaOffice**. The 2.0 version number is shown in Settings → About, and
backup files are written with `"version": 2`.

---

## What SamosaOffice is — and isn't

**It is** a focused, local-first office suite: write a document, build a
spreadsheet with real formulas, preview almost any file, and run on-device
writing analysis — without creating an account or sending a byte anywhere.

**It isn't** a cloud drive, a real-time collaboration tool, or a pixel-perfect
clone of Microsoft Office. There is no sync, no sharing links, no server-side
conversion and no OCR.

That focus explains the design:

- **Local by construction.** IndexedDB is the database. There is no upload
  endpoint to leak, log or retain.
- **Familiar, not identical.** Menus, toolbars and shortcuts follow Google
  Workspace conventions, but the layout and features are deliberately smaller.
- **Honest imports.** DOCX and XLSX round-trips cover text, structure, values,
  formulas and common styling — not every feature of the original file.
- **One workspace.** Documents, spreadsheets, the viewer and settings share the
  same shell and command palette.
- **No lock-in.** Everything can be exported, and Settings can write a single
  JSON backup of all local files.

---

## Screenshots

Real screenshots of the deployed app (Chrome, dark theme):

| Workspace | Landing page |
|---|---|
| <img src="docs/images/screenshot-desktop.png" width="720" alt="SamosaOffice workspace with document and spreadsheet templates"> | <img src="docs/images/screenshot-landing.png" width="720" alt="SamosaOffice landing page"> |

| Compact |
|---|
| <img src="docs/images/screenshot-mobile.png" width="260" alt="SamosaOffice on a narrow screen"> |

The workspace opens on templates and recent files. The landing page, user
guide, FAQ and contact page share the same design language. On narrow screens
the navigation collapses and the editor page scales to fit.

---

## Features

### Documents

A content-editable page with a menu bar, a single formatting toolbar and a
print-ready canvas.

| Area | What you get |
|---|---|
| **Menus** | File, Edit, View, Insert, Format, Tools, Help |
| **Styles** | Normal, Heading 1–4, Quote, Code |
| **Type** | Font family, point size, bold, italic, underline, strikethrough, superscript, subscript |
| **Color** | Text color and highlight palettes, plus a custom color picker |
| **Paragraphs** | Left, center, right, justify, indents, single/1.15/1.5/double spacing |
| **Lists** | Bulleted, numbered (decimal, Roman, lower Roman) and checklists |
| **Tables** | Size picker up to 8 × 8; add/delete rows and columns; delete table |
| **Images** | Insert, paste or drop; width presets 25–100%; wrap text; remove |
| **Links** | Web, email and phone links; unsafe schemes are rejected |
| **Insert** | Horizontal line, page break, date/time, special characters, shapes |
| **Structure** | Table of contents generated from headings; live outline panel |
| **Review** | Find and replace, word count, browser spell check, read aloud |
| **Page** | A4, Letter, Legal or custom size; portrait/landscape; narrow/normal/wide margins; 1–3 columns; page border |
| **View** | Zoom 50–200%, focus mode, full screen |
| **Import** | DOCX, HTML, Markdown, TXT, RTF, PDF text, JSON, XML, logs |
| **Export** | DOCX, PDF (print dialog), HTML, Markdown, TXT |

Autosave runs on a configurable delay (0.5–5 seconds, 1 second by default).
The page is sanitized when loaded and when saved, and the status pill shows
**Saving**, **Saved** or **Unsaved**.

### Spreadsheets

A virtualized grid with a formula bar, name box and Excel-compatible clipboard.

| Area | What you get |
|---|---|
| **Grid** | Virtualized rows, resizable columns, frozen header row and first column |
| **Selection** | Click, drag, Shift-click, whole row/column, keyboard navigation |
| **Editing** | Type, double-click, Enter, F2, formula bar; Enter moves down, Tab moves right, Esc cancels |
| **Formulas** | 84 functions, cross-sheet references, `$` anchors, ranges and operators |
| **Formatting** | Bold, italic, underline, strikethrough, text color, fill, alignment, wrap, borders |
| **Numbers** | General, number, currency (USD/EUR/GBP/INR/JPY), percent, date, text |
| **Data** | Sort A→Z/Z→A, per-column filters, remove duplicate rows, trim whitespace |
| **Rows and columns** | Insert/delete with formula reference rewriting; add 100 rows or 10 columns |
| **Sheets** | Multiple tabs, rename, duplicate, move, delete |
| **Charts** | Bar, line, area and pie from a selection; export PNG or SVG |
| **Tools** | AutoSum, Data Lens, find, undo/redo (80 steps), selection statistics |
| **Import** | XLSX, CSV, TSV |
| **Export** | XLSX, CSV, TSV, PDF (print) |

Errors are explicit: `#DIV/0!`, `#VALUE!`, `#REF!`, `#NAME?`, `#N/A`, `#NUM!`
and `#CIRC!` for circular references. The formula engine memoizes results and
detects cycles while evaluating.

### Document viewer

Drop up to 20 files (200 MB each) into the viewer. Every file gets its own tab.

| Type | Rendering |
|---|---|
| **PDF** | The browser's built-in reader, in a sandboxed frame |
| **DOCX, Markdown, HTML** | Cleaned HTML in a script-free `sandbox` iframe |
| **XLSX, CSV, TSV** | Sheet tabs and an HTML table (up to 2,000 rows shown) |
| **Images** | Zoom 25–400% and rotate in 90° steps |
| **Video and audio** | Native HTML5 playback |
| **Code, JSON, text** | Line-numbered view, up to 20,000 lines |
| **Anything else** | A clear "preview not available" card with a download button |

The details panel shows name, type, size, modified date, sheet/row counts, and
word/reading-time/readability for text. **Edit a copy** imports supported files
into Docs or Sheets.

### Samosa Lens

Lens is an on-device analyst, not a cloud AI. It uses deterministic statistics.

**For documents**

- **Clarity score (0–100)** combining Flesch reading ease, average sentence
  length, long sentences, passive voice and adverb density.
- **Readability band** (Very easy → Very difficult) and Flesch score.
- **Tone** estimate: Positive, Neutral or Critical, from a small lexicon.
- **Key topics** by meaningful word frequency; click a topic to find it.
- **Instant summary** — extractive, scored by keyword frequency, capped at four
  sentences, and insertable at the top of the document.
- **Outline** and **table of contents** generation.
- **Style signals** for long sentences, passive voice and `-ly` adverbs.
- **Smart actions** to clean up spacing and empty lines.

**For spreadsheets (Data Lens)**

- Live selection statistics (sum, average, count, min, max).
- Per-column profiling: type, filled cells, unique values, numeric summary or
  top values.
- One-click charts, color scales and duplicate highlighting.

Nothing leaves the tab. There is no model download and no API call.

### Workspace and settings

- **Templates**: blank document, project report, formal letter, résumé, meeting
  notes; blank spreadsheet, monthly budget, invoice, task tracker.
- **Recent files** with search (including document text), filter, sort, list or
  grid view, rename, duplicate, download and delete.
- **Drag and drop** files anywhere on the dashboard to import (up to 20 at once).
- **Command palette** (`Ctrl/Cmd + K`) for commands, templates and files.
- **Settings**: theme (light/dark/system), six accent colors, compact density,
  reduced motion, default font and size, autosave delay, spell check, Lens
  auto-open, currency, gridlines and delete confirmation.
- **Data & privacy**: storage estimate, persistent-storage request, JSON backup
  and restore, and a full local wipe.

### Privacy and PWA

- **No uploads, accounts, cookies or analytics.**
- Production builds ship a strict Content Security Policy: only same-origin
  scripts, styles, images, fonts, frames and workers.
- Imported and restored HTML passes through an allowlist sanitizer.
- Viewer previews are sandboxed with scripts disabled.
- CSV exports prefix risky `=`, `+`, `-` and `@` values to prevent formula
  injection in other spreadsheet apps.
- The service worker (`samosaoffice-v4`) caches the app shell so the suite can
  reopen offline after the first visit.
- The web manifest starts at `./#/app` and installs as a standalone app.

---

## How it works

```mermaid
flowchart TD
    A["Hash route"] --> B{"Site or workspace?"}
    B -->|"/", "/guide", "/faq", "/contact"| C["SiteLayout<br/>marketing pages"]
    B -->|"/app"| D["Dashboard<br/>templates + recent files"]
    B -->|"/app/doc/:id"| E["DocEditor<br/>contentEditable"]
    B -->|"/app/sheet/:id"| F["SheetEditor<br/>virtual grid"]
    B -->|"/app/viewer"| G["Viewer<br/>sandboxed previews"]
    B -->|"/app/settings"| H["SettingsPage"]

    E <--> I[("IndexedDB<br/>samosa-office-db")]
    F <--> I
    D <--> I
    H <--> I

    E --> J["sanitizeHTML"]
    E --> K["DOCX / PDF text import"]
    E --> L["DOCX / HTML / MD export"]
    F --> M["formula engine<br/>memo + cycle guard"]
    F --> N["XLSX / CSV import-export"]
    G --> O["sandbox iframe<br/>CSP: default-src 'none'"]
    I --> P["JSON backup / restore"]
```

### Storage model

| Item | Where | Notes |
|---|---|---|
| Documents and spreadsheets | IndexedDB `samosa-office-db`, store `documents` | Keyed by `id`; indexes on `type` and `updatedAt` |
| Settings | `localStorage` key `samosa-settings-v2` | Legacy `samosa-office-theme` is migrated |
| Theme before first paint | `public/theme-init.js` | Reads the same settings key and applies `.dark` |
| Backup | Downloaded JSON | `{ app: "SamosaOffice", version: 2, exportedAt, documents }` |
| Service worker | Cache `samosaoffice-v4` | App shell only; user files are never cached |

The app opens the database once and reuses the connection. A `versionchange`
event closes it so another tab can upgrade. Every document is written whole;
there is no partial-save format.

### Documents pipeline

The editor is **uncontrolled** for smooth typing. `innerHTML` is written once
per document id, then the browser owns the DOM.

1. Load `doc.content` → `sanitizeHTML()` → editor.
2. On input, update word/page counts and render the outline.
3. After the autosave delay, serialize `innerHTML` → sanitize → save to
   IndexedDB.
4. Export paths build from the same sanitized HTML:
   - **DOCX** — `docx.ts` walks block elements and emits WordprocessingML
     (paragraphs, headings, lists, tables, images, alignment, colors).
   - **PDF** — a dedicated print stylesheet hides the app chrome; the browser's
     print dialog produces the PDF.
   - **HTML / Markdown / TXT** — `sanitize.ts` converts the DOM to the target
     format.
5. `beforeunload` flushes a dirty document.

Uploaded images are embedded as base64 data URLs and downscaled in the browser
before insertion, so the document stays a single stored object.

### Spreadsheet engine

The grid is **virtualized**: only rows inside the viewport (plus a small
buffer) are rendered, so 100-row default sheets and much larger ones scroll
smoothly.

`SheetEditor` holds `sheets: SpreadsheetSheet[]` as the source of truth. Each
change goes through `update()`, which snapshots the previous workbook for
undo/redo (80 steps) and marks the document dirty.

Formulas are handled by `formula.ts`:

1. **Tokenize and parse** into an AST; parsed formulas are cached (up to 5,000).
2. **Evaluate** with a context that resolves cell references, ranges, sheet
   names and `$` anchors.
3. **Memoize** each cell by `sheetId|row:col`.
4. **Detect cycles** with a `visiting` set and return `#CIRC!`.

`shiftFormula()` rewrites A1 references when rows or columns are inserted or
deleted, and returns `#REF!` for references that fall outside the sheet.
`formatValue()` applies number, currency, percent, date and text formats at
display time, so the stored value and the shown value stay separate.

XLSX export writes a minimal OOXML package with shared strings, styles, column
widths and live `<f>` formulas; XLSX import reads the workbook, relationships,
shared strings and up to 50 sheets.

### Import and export

| Direction | Formats | What is preserved |
|---|---|---|
| **Into Docs** | DOCX, HTML, Markdown, TXT, RTF, PDF (text), JSON, XML, logs | Headings, paragraphs, lists, tables, bold/italic/underline, colors and alignment from DOCX; formatting from HTML/Markdown |
| **Out of Docs** | DOCX, HTML, Markdown, TXT, PDF | Structure and the formatting subset above |
| **Into Sheets** | XLSX, CSV, TSV | Values, formulas, sheet names, column widths, bold headers |
| **Out of Sheets** | XLSX, CSV, TSV | Values, live formulas, basic styles, media type |
| **Into Viewer** | PDF, DOCX, XLSX, CSV, TSV, MD, HTML, images, video, audio, code, text | Read-only preview |

Import limits are explicit: **50 MB** for files that become editable, **200 MB**
for viewer-only files. The viewer keeps at most 20 open tabs and displays up to
2,000 spreadsheet rows and 20,000 code lines.

DOCX and XLSX are simplified readers/writers, not full Office engines. Complex
layouts, comments, tracked changes, charts, embedded objects and macros are not
reproduced. PDF text import is **best effort** and only works for simple,
uncompressed PDFs; it is never OCR.

### Viewer sandbox

HTML-ish previews (DOCX, Markdown, HTML) are rendered into an iframe with
`sandbox=""` and a CSP of `default-src 'none'; img-src data:; style-src
'unsafe-inline'`. Scripts cannot run, forms cannot submit, and external
resources cannot load. PDFs use the browser's own viewer through an object URL.

---

## Architecture

```mermaid
flowchart LR
    subgraph UI["UI layer · React"]
        APP["App.tsx<br/>routes + providers"]
        SITE["site/<br/>Landing · Guide · FAQ · Contact"]
        WORK["workspace/<br/>Dashboard · DocEditor · SheetEditor · Viewer"]
        COMP["components/<br/>MenuBar · Popover · CommandPalette · Toasts"]
        CSS["index.css<br/>design system"]
    end

    subgraph STATE["State and services"]
        STORE["app/store.tsx<br/>settings · docs · toasts · commands"]
        ROUTER["app/router.ts<br/>hash routing"]
        SETTINGS["lib/settings.ts"]
        STORAGE["lib/storage.ts<br/>IndexedDB"]
    end

    subgraph CORE["Document core"]
        DOCS["lib/documents.ts<br/>normalize · templates"]
        DOCX["lib/docx.ts<br/>DOCX + PDF text"]
        XLSX["lib/xlsx.ts"]
        FORMULA["lib/formula.ts"]
        LENS["lib/lens.ts"]
        SAN["lib/sanitize.ts"]
        FILES["lib/files.ts"]
        OPS["sheet/sheetOps.ts"]
    end

    subgraph PLATFORM["Browser platform"]
        IDB[("IndexedDB")]
        LS[("localStorage")]
        DOM["DOMParser · contentEditable"]
        SW["Service worker<br/>app-shell cache"]
        DL["Blob + a[download]"]
        PRINT["window.print()"]
    end

    APP --> SITE
    APP --> WORK
    APP --> STORE
    APP --> ROUTER
    WORK --> COMP
    WORK --> DOCS
    WORK --> DOCX
    WORK --> XLSX
    WORK --> FORMULA
    WORK --> LENS
    WORK --> SAN
    WORK --> FILES
    WORK --> OPS
    STORE --> SETTINGS
    STORE --> STORAGE
    SETTINGS --> LS
    STORAGE --> IDB
    DOCS --> FORMULA
    DOCX --> SAN
    SAN --> DOM
    WORK --> DL
    WORK --> PRINT
    SW --> APP
    CSS --> APP
```

### Layers

| Layer | Files | Owns |
|---|---|---|
| **Routing and shell** | `App.tsx`, `app/router.ts`, `main.tsx` | Hash routes, document titles, providers, lazy page loading |
| **Site** | `site/*` | Landing, guide, FAQ, contact, shared layout |
| **Workspace** | `workspace/*` | Dashboard, editors, viewer, settings, top bar |
| **Components** | `components/*` | Menu bar, popovers, modals, switches, command palette, toasts, brand marks |
| **State** | `app/store.tsx` | Settings, documents, toasts, scoped commands, palette state |
| **Core** | `lib/*` | Storage, documents, DOCX, XLSX, formulas, Lens, sanitizer, files, settings |
| **Platform** | browser APIs | IndexedDB, localStorage, DOMParser, print, downloads, service worker |

Editors and secondary pages are **lazy-loaded** with `React.lazy` and a
`Suspense` fallback. A visitor who only reads the landing page never downloads
the editors or the XLSX parser. In the production build they become separate
chunks (see [Performance notes](#performance-notes)).

### Routes

| Route | Page |
|---|---|
| `#/` | Landing |
| `#/guide` | User guide |
| `#/faq` | FAQ |
| `#/contact` | Contact |
| `#/app` | Workspace home |
| `#/app/doc/:id` | Document editor |
| `#/app/sheet/:id` | Spreadsheet editor |
| `#/app/viewer` | Document viewer |
| `#/app/settings` | Settings |

Routing is hash-based, so the static host needs no SPA rewrite rule and the
same `dist/` works from any subdirectory.

### State and data flow

- `AppProvider` is the single store. It loads settings synchronously, opens
  IndexedDB on mount, and exposes document CRUD plus toast and command
  registration.
- Documents are held in `docs: AnyDocument[]`, newest first. Editors receive a
  **normalized** copy (`normalizeDocument`) that upgrades legacy `csv` and
  `presentation` records into editable shapes.
- Settings are applied to `<html>` as CSS classes and variables (`dark`,
  `compact`, `reduce-motion`, `--accent`), so theme changes do not re-render
  the tree.
- `useCommands(scope, commands)` registers context-sensitive palette commands
  while an editor is mounted and removes them on unmount.
- Object URLs for viewer files are revoked on close and unmount.
- Autosave is debounced in each editor; the `beforeunload` handler flushes a
  dirty document.

---

## Component map

| File | Size | Responsibility |
|---|---:|---|
| `src/App.tsx` | ~2.0 KB | Providers, route table, document titles, lazy page switching |
| `src/app/store.tsx` | ~5.0 KB | Settings, document CRUD, toasts, scoped commands, palette |
| `src/app/router.ts` | <1 KB | `currentPath`, `navigate`, `useRoute` |
| `src/workspace/Dashboard.tsx` | ~13 KB | Templates, search, filters, file list/grid, import, duplicate, rename, delete |
| `src/workspace/doc/DocEditor.tsx` | ~50 KB | Menus, toolbar, page layout, autosave, export, modals, shortcuts |
| `src/workspace/doc/editorDom.ts` | ~7 KB | Selection helpers, font sizes, colors, tables, TOC, find ranges, symbols |
| `src/workspace/doc/FindReplace.tsx` | ~4 KB | Match highlighting, replace one/all, case and whole-word options |
| `src/workspace/doc/LensPanel.tsx` | ~7 KB | Clarity ring, metrics, tone, topics, summary, outline, smart actions |
| `src/workspace/sheet/SheetEditor.tsx` | ~60 KB | Virtual grid, selection, editing, formulas, menus, charts, Data Lens |
| `src/workspace/sheet/sheetOps.ts` | ~5 KB | Ranges, raw cells, styles, rows/cols, sorting, clipboard grids |
| `src/workspace/sheet/Chart.tsx` | ~6 KB | SVG bar, line, area and pie charts |
| `src/workspace/viewer/Viewer.tsx` | ~14 KB | Tabs, previews, sandbox, zoom/rotate, details, edit a copy |
| `src/workspace/SettingsPage.tsx` | ~11 KB | Appearance, editing, spreadsheet, privacy and about sections |
| `src/workspace/importers.ts` | ~2.5 KB | File-extension dispatch into document and sheet shapes |
| `src/lib/formula.ts` | ~28 KB | Tokenizer, parser, evaluator, 84 functions, formatting, reference shifting |
| `src/lib/docx.ts` | ~17 KB | DOCX reader/writer and best-effort PDF text extraction |
| `src/lib/xlsx.ts` | ~8 KB | XLSX reader/writer |
| `src/lib/lens.ts` | ~7.5 KB | Readability, tone, keywords, summaries, column profiles |
| `src/lib/sanitize.ts` | ~8 KB | Allowlist sanitizer, text/HTML/Markdown conversion |
| `src/lib/storage.ts` | ~2.4 KB | IndexedDB CRUD, storage estimate, persistence request |
| `src/lib/documents.ts` | ~9 KB | Defaults, normalization, sheet helpers, templates |
| `src/lib/settings.ts` | ~3 KB | Settings shape, defaults, accents, fonts, apply/persist |
| `src/lib/files.ts` | ~3.5 KB | Downloads, names, CSV parse/serialize, limits, file picker, IDs |
| `src/components/CommandPalette.tsx` | ~6.5 KB | Fuzzy command/file search with keyboard control |
| `src/components/ui.tsx` | ~5.5 KB | Tool buttons, popovers, switches, modals, menu bar |
| `src/components/Brand.tsx` | ~2.7 KB | Logo, wordmark, GitHub/LinkedIn marks, contact constants |
| `src/index.css` | ~76 KB | Design system: light/dark themes, layout, editors, print styles |
| `src/site/*` | ~37 KB | Landing, guide, FAQ, contact and shared site layout |
| `vite.config.js` | ~1.4 KB | CSP injection, chunking, base path, production React |
| `public/sw.js` | ~1.6 KB | App-shell cache and network-first navigation |
| `public/theme-init.js` | <1 KB | Pre-paint theme application |

The detailed, line-by-line reference is in
**[docs/FILE_STRUCTURE.md](docs/FILE_STRUCTURE.md)**.

---

## File structure

```text
samosa-office/
├── .figma/
│   ├── README.md                    # Figma Make support notes
│   └── make/                        # install, dev, build and deploy scripts
├── .github/
│   └── workflows/
│       └── ci.yml                   # npm ci → typecheck → build → artifact
├── docs/
│   ├── ARCHITECTURE.md              # deep dive: state, editors, storage, security
│   ├── FILE_STRUCTURE.md            # annotated every-file reference
│   ├── UML.md                       # component, class, sequence and state diagrams
│   ├── COMPARISON.md                # SamosaOffice vs 8 tools
│   ├── BUILDING.md                  # local dev, deploy, release, troubleshooting
│   └── images/
│       ├── logo.png                 # 256 px mark for the README
│       ├── banner.svg               # repository banner
│       ├── screenshot-desktop.png   # real workspace screenshot
│       ├── screenshot-landing.png   # real landing page screenshot
│       └── screenshot-mobile.png    # real compact screenshot
├── public/
│   ├── fonts/                       # Lora and Open Sans (SIL OFL)
│   ├── images/                      # hero artwork (JPG + WebP)
│   ├── apple-touch-icon.png
│   ├── icon-192.png
│   ├── icon-512.png
│   ├── icon.svg
│   ├── manifest.webmanifest
│   ├── sw.js
│   └── theme-init.js
├── src/
│   ├── app/
│   │   ├── router.ts                # hash router
│   │   └── store.tsx                # global store
│   ├── components/
│   │   ├── Brand.tsx
│   │   ├── CommandPalette.tsx
│   │   ├── Toasts.tsx
│   │   └── ui.tsx
│   ├── lib/
│   │   ├── documents.ts
│   │   ├── docx.ts
│   │   ├── files.ts
│   │   ├── formula.ts
│   │   ├── lens.ts
│   │   ├── sanitize.ts
│   │   ├── settings.ts
│   │   ├── storage.ts
│   │   └── xlsx.ts
│   ├── site/
│   │   ├── Contact.tsx
│   │   ├── Faq.tsx
│   │   ├── Guide.tsx
│   │   ├── Landing.tsx
│   │   └── SiteLayout.tsx
│   ├── workspace/
│   │   ├── doc/
│   │   │   ├── DocEditor.tsx
│   │   │   ├── editorDom.ts
│   │   │   ├── FindReplace.tsx
│   │   │   └── LensPanel.tsx
│   │   ├── sheet/
│   │   │   ├── Chart.tsx
│   │   │   ├── SheetEditor.tsx
│   │   │   └── sheetOps.ts
│   │   ├── viewer/
│   │   │   └── Viewer.tsx
│   │   ├── AppTopBar.tsx
│   │   ├── Dashboard.tsx
│   │   ├── SettingsPage.tsx
│   │   ├── Workspace.tsx
│   │   └── importers.ts
│   ├── App.tsx
│   ├── index.css
│   ├── main.tsx
│   ├── types.ts
│   └── vite-env.d.ts
├── .gitattributes
├── .gitignore
├── CHANGELOG.md
├── CONTRIBUTING.md
├── LICENSE
├── README.md
├── SECURITY.md
├── THIRD_PARTY_NOTICES.md
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
└── vite.config.js
```

Generated and ignored: `node_modules/`, `dist/`, `.vercel/`, logs and OS files.
`.figma/make` is kept because Figma Make reuses it when the repository is
imported again. `.figma/design-context` is ignored.

---

## UML

A simplified view; the full diagrams — including save, import, export, viewer
and settings sequences — are in **[docs/UML.md](docs/UML.md)**.

```mermaid
classDiagram
    direction LR

    class AppProvider {
        +settings: Settings
        +docs: AnyDocument[]
        +docsLoaded: boolean
        +toasts: ToastItem[]
        +commands: Command[]
        +saveDoc(doc)
        +removeDoc(id)
        +clearDocs()
        +toast(message, kind)
        +setScopedCommands(scope, commands)
    }

    class DocEditor {
        -name: string
        -page: PageSetup
        -formatState: FormatState
        -zoom: number
        +persist()
        +exportAs(kind)
        +printDoc()
        +insertTOC()
    }

    class SheetEditor {
        -sheets: SpreadsheetSheet[]
        -selection: Sel
        -filters: Record
        +update(fn)
        +undo()
        +redo()
        +openChart(type)
        +exportAs(kind)
    }

    class FormulaEngine {
        +evaluateFormula(formula, ctx)
        +createCalculator(sheets)
        +formatValue(value, style, currency)
        +shiftFormula(formula, axis, at, delta)
        +FUNCTION_NAMES
    }

    class Storage {
        +saveDocument(doc)
        +getDocument(id)
        +getAllDocuments()
        +deleteDocument(id)
        +clearAllDocuments()
        +storageEstimate()
        +requestPersistence()
    }

    class Sanitizer {
        +sanitizeHTML(html)
        +escapeHTML(text)
        +htmlToText(html)
        +markdownToHTML(md)
        +htmlToMarkdown(html)
        +textToHTML(text)
    }

    class Viewer {
        -items: Item[]
        -activeId: string
        -zoom: number
        +add(files)
        +close(id)
        +editCopy()
    }

    AppProvider --> Storage
    AppProvider --> DocEditor
    AppProvider --> SheetEditor
    AppProvider --> Viewer
    DocEditor --> Sanitizer
    SheetEditor --> FormulaEngine
    Viewer --> Sanitizer
    SheetEditor --> Storage
    DocEditor --> Storage
```

Document lifecycle:

```mermaid
stateDiagram-v2
    [*] --> Loading: open route
    Loading --> Saved: read from IndexedDB
    Saved --> Dirty: input or format change
    Dirty --> Saving: autosave delay
    Saving --> Saved: write succeeds
    Saving --> Unsaved: write fails
    Dirty --> Saving: Ctrl+S / leave page
    Saved --> [*]: navigate away
```

---

## How it compares

> **Method.** The table reflects publicly documented behaviour and typical free
> tiers. Vendors change limits often; verify anything important on their site.
> This is not a controlled benchmark. SamosaOffice's capabilities are taken from
> its source and build.

| | **SamosaOffice** | Google Docs / Sheets | Microsoft 365 web | OnlyOffice | LibreOffice | Notion | Zoho Office | Etherpad |
|---|---|---|---|---|---|---|---|---|
| **Runs fully on your device** | **Yes** | No | No | Self-host option | **Yes (desktop)** | No | No | Self-host |
| **Account required** | **No** | Yes | Yes | Self-host | No | Yes | Yes | No |
| **Files stored locally by default** | **Yes (IndexedDB)** | No | No | Self-host | **Yes** | No | No | Self-host |
| **Docs + sheets in one app** | **Yes** | Yes | Yes | Yes | Yes | Partial | Yes | No |
| **DOCX / XLSX import & export** | **Yes (simplified)** | Yes | Yes | Yes | Yes | Import only | Yes | No |
| **Real spreadsheet formulas** | **Yes (84 functions)** | Yes | Yes | Yes | Yes | Basic | Yes | No |
| **On-device writing analysis** | **Yes (Lens)** | No | Partial | No | No | No | No | No |
| **File viewer (PDF, Office, media)** | **Yes** | Partial | Partial | Partial | No | No | Partial | No |
| **Real-time collaboration** | **No** | Yes | Yes | Yes | No | Yes | Yes | Yes |
| **Cloud sync / share links** | **No** | Yes | Yes | Yes | No | Yes | Yes | No |
| **Works offline / PWA** | **Yes (app shell)** | Partial | Partial | Self-host | **Yes** | Partial | Partial | Self-host |
| **Open source** | **Yes, MIT** | No | No | **Yes (AGPL)** | **Yes (MPL)** | No | No | **Yes (Apache)** |
| **Price** | **Free** | Freemium | Subscription | Free/paid | Free | Freemium | Freemium | Free |

### Where SamosaOffice wins

- **Privacy by construction.** There is no upload code and no backend. You can
  confirm with DevTools → Network that no request carries file data.
- **No account, no quota, no ads, no tracking.**
- **Local persistence with an escape hatch.** IndexedDB keeps files between
  visits, and one JSON backup moves everything to another browser.
- **Docs, sheets, viewer and analysis in one place**, including DOCX/XLSX
  round-trips and a script-free preview sandbox.
- **Lens is genuinely local.** It is deterministic statistics, not a cloud AI
  call, so it works offline and cannot leak text.
- **Small, auditable codebase.** About 5,600 lines of TypeScript and CSS; MIT.

### Where SamosaOffice loses

- **No collaboration or sync.** Files live on one device and one browser. Real-
  time editing would require a server, which conflicts with the design.
- **Simplified Office fidelity.** Complex DOCX layouts, comments, tracked
  changes, charts, macros and embedded objects are not preserved. XLSX support
  covers values, formulas, sheet names, widths and bold text, not every style.
- **No direct PDF generation.** "Download PDF" opens the print dialog; choose
  **Save as PDF**. PDF text import is best effort and does not OCR scans.
- **No cloud file picker or share links.** Import and export happen through the
  local file system.
- **Device-bound limits.** Very large files depend on browser memory; editable
  imports are capped at 50 MB and the viewer at 200 MB.
- **Not a full Excel engine.** No pivot tables, macros, array formulas, external
  data connections or iterative calculation.

### Choose by need

| If you want… | Choose |
|---|---|
| Private documents and sheets with no sign-up | **SamosaOffice** |
| Real-time editing with other people | Google Docs/Sheets, Microsoft 365 or OnlyOffice |
| Maximum DOCX/XLSX fidelity | Microsoft 365 or LibreOffice |
| Self-hosted Office suite for a team | OnlyOffice |
| A local notes and database hybrid | Notion or Obsidian |
| A quick, script-free file preview | **SamosaOffice Viewer** |

The longer version, with per-tool notes, is in
**[docs/COMPARISON.md](docs/COMPARISON.md)**.

---

## Privacy and permissions

SamosaOffice has **no backend**. After the static files load, every operation is
local.

| Item | Behaviour |
|---|---|
| **File upload** | None. Files stay in the tab or in IndexedDB. |
| **Analytics / telemetry** | None. No Google Analytics, no Sentry, no pixels. |
| **Cookies** | None set by the app. |
| **Accounts** | None. |
| **Third-party requests** | None at runtime; fonts and libraries are bundled. |
| **Service worker** | Caches the app shell and static assets for offline reuse. |
| **Downloads** | Created locally with object URLs and `<a download>`. |
| **Clipboard** | Written only when you click **Copy** in Lens or use normal copy/paste. |
| **Browser permissions** | File picker and optional persistent storage. No camera, microphone, location or contacts. |

**What to check yourself:** open DevTools → Network, create and save a file, and
confirm no request body contains it. The only traffic should be the initial page
load and cached assets.

Report a privacy or security problem through the process in
**[SECURITY.md](SECURITY.md)**.

---

## Install and use

### Use the hosted app

1. Open **https://samosaoffice.vercel.app**.
2. Choose a template, or click **Open file** / drag files onto the page.
3. Work in **Docs** or **Sheets**; your changes autosave to this browser.
4. Use **File → Download** to export DOCX, PDF, XLSX, CSV, HTML, Markdown or TXT.
5. Open **Viewer** to preview PDFs, Office files, images, media and code.
6. Open **Settings → Data & privacy → Backup** before clearing browser data.

On mobile, use the browser's **Add to Home screen** / **Install app** action.
The manifest and service worker make it behave like a standalone app.

### Move to another device

1. **Settings → Data & privacy → Backup** downloads a JSON file.
2. Open SamosaOffice on the other device.
3. **Settings → Data & privacy → Restore** and choose the JSON file.

Backups include every document and spreadsheet, not settings.

### Self-host

The build is a static `dist/` folder. Any static host works (Netlify, Cloudflare
Pages, GitHub Pages, S3, nginx). See [Deploy](#deploy).

---

## Build from source

Requirements: **Node.js 20+** (22 recommended) and npm.

```bash
git clone https://github.com/sanjay102432/samosa-office.git
cd samosa-office

npm ci               # reproducible install from package-lock.json
npm run dev          # http://localhost:5173
npm run typecheck    # tsc --noEmit
npm run build        # production build in dist/
npm run preview      # serve dist/ locally
```

The production build emits a warning that `theme-init.js` cannot be bundled
without `type="module"`. That is expected: the file is a plain script in
`public/`, loaded before React to apply the saved theme without a flash.

Full details, including release steps and troubleshooting, are in
**[docs/BUILDING.md](docs/BUILDING.md)**.

---

## Deploy

The live site is deployed on **Vercel**:
**https://samosaoffice.vercel.app**.

### Vercel dashboard

1. Push this repository to GitHub.
2. Vercel → **Add New… → Project** → import `samosa-office`.
3. Framework preset: **Vite**.
4. Root directory: `./` (the app is at the repository root).
5. Build command: `npm run build`; output directory: `dist`.
6. Deploy.

Vercel then deploys every push to `main` and gives preview URLs for pull
requests. The existing project is named `samosaoffice`; its `.vercel/project.json`
is local-only and is never committed.

### Vercel CLI

```bash
npm i -g vercel
vercel          # link/preview
vercel --prod   # production
```

### Any static host

```bash
npm run build
# upload the contents of dist/
```

Routing uses the URL hash, so no SPA rewrite rule is required. Serve over HTTPS
so the service worker can register (localhost is exempt).

> [!IMPORTANT]
> Rebuild rather than copying `dist/` between hosts. Vite fingerprints chunk
> names, and the service worker expects the hashed assets that belong to the
> current `index.html`.

---

## Performance notes

Measured from a local production build on 2026-12-01 (`npm run build`):

| Asset | Size | Notes |
|---|---:|---|
| `OpenSans-Variable.ttf` | ~520 KB | Bundled font for UI and documents |
| `Lora-Variable.ttf` | ~207 KB | Bundled serif for documents |
| `react-*.js` | ~142 KB (46 KB gzip) | React runtime, separate chunk |
| `jszip-*.js` | ~97 KB (30 KB gzip) | Loaded only for Office import/export |
| `index-*.js` | ~71 KB (25 KB gzip) | Shell, store, dashboard, site pages |
| `index-*.css` | ~65 KB (14 KB gzip) | Design system and layouts |
| `DocEditor-*.js` | ~55 KB (17 KB gzip) | Lazy-loaded on first document open |
| `SheetEditor-*.js` | ~50 KB (17 KB gzip) | Lazy-loaded on first spreadsheet open |
| `Viewer-*.js` | ~13 KB | Lazy-loaded on first viewer open |
| `samosaoffice-hero.webp` | ~53 KB | Landing hero (JPEG fallback ~81 KB) |
| **Whole `dist/`** | **~1.5 MB** | Includes fonts, icons and artwork |

Choices that keep the app responsive:

- Editors, the viewer, the guide and the XLSX parser are split into separate
  chunks and loaded on demand.
- The spreadsheet grid is virtualized; only visible rows render.
- Formula results are memoized per cell and parsed formulas are cached.
- Lens uses `useDeferredValue` so typing stays smooth while analysis updates.
- IndexedDB writes are debounced; autosave does not block input.
- The service worker serves hashed assets from cache on repeat visits.

The two variable fonts are the largest fixed cost. Subsetting them to Latin
would cut roughly 500 KB; it is listed on the roadmap because the current
release keeps the full character sets for imported documents.

---

## FAQ and limitations

<details>
<summary><b>Are my files uploaded anywhere?</b></summary>

No. The app has no upload code and no backend. Documents live in IndexedDB on
your device, and viewer files are read with object URLs. You can verify with
DevTools → Network.
</details>

<details>
<summary><b>Does it work offline?</b></summary>

After the first visit, the service worker caches the app shell and hashed
assets. Reopen the installed app or the same URL without a connection. The first
load and updates need network access.
</details>

<details>
<summary><b>Where are my files stored?</b></summary>

In IndexedDB database `samosa-office-db`, object store `documents`. Settings use
`localStorage`. Clearing site data or using private browsing removes them.
Download backups regularly.
</details>

<details>
<summary><b>Do files sync between devices?</b></summary>

No. There is no server and no sync. Use **Settings → Data & privacy → Backup**
and **Restore** to move files manually.
</details>

<details>
<summary><b>How faithful are DOCX and XLSX imports?</b></summary>

DOCX: text, headings, lists, tables, bold/italic/underline, colors and
alignment. XLSX: values, formulas, sheet names, column widths and bold cells.
Complex layouts, comments, tracked changes, images, charts, macros and embedded
objects are simplified or dropped. Always check an important file after
importing.
</details>

<details>
<summary><b>How do I create a PDF?</b></summary>

Use **File → Download PDF** (or `Ctrl/Cmd + P`) and choose **Save as PDF** in the
print dialog. Only the page is printed, without the app chrome. PDF generation
is done by the browser's print engine, not by a PDF library.
</details>

<details>
<summary><b>Why didn't my PDF import any text?</b></summary>

PDF import is best effort for simple, uncompressed PDFs. Scanned pages,
compressed object streams and unusual encodings have no extractable text. Open
those files in the **Viewer** instead; OCR is not supported.
</details>

<details>
<summary><b>Which formulas are supported?</b></summary>

84 functions: 78 worksheet functions plus `IF`, `IFS`, `IFERROR`, `IFNA`,
`SWITCH` and `CHOOSE`. Categories include math, statistics, logic, text, date,
lookup and a basic `PMT`. Cross-sheet references (`Sheet2!A1`) and `$` anchors
work. Pivot tables, macros, array formulas and external data are not supported.
</details>

<details>
<summary><b>Is Samosa Lens AI?</b></summary>

No. It uses deterministic statistics: Flesch readability, sentence and word
counts, a small positive/negative lexicon, keyword frequency and extractive
sentence scoring. It runs locally and sends nothing anywhere.
</details>

<details>
<summary><b>Can several people edit the same file?</b></summary>

Not live. There is no server, so real-time collaboration is out of scope. You
can export a file and send it, then import the returned copy.
</details>

<details>
<summary><b>What are the file-size limits?</b></summary>

50 MB per editable import, 200 MB per viewer file, 20 files at once in the
viewer and dashboard import, 2,000 spreadsheet rows and 20,000 code lines shown
in the viewer. Limits exist to protect browser memory.
</details>

<details>
<summary><b>Is it safe to open files from other people?</b></summary>

HTML-ish previews run in a `sandbox` iframe with scripts disabled and a
`default-src 'none'` CSP. Imported and restored HTML is sanitized with an
allowlist before display or editing. PDFs use the browser's viewer. You should
still treat unknown files with normal caution.
</details>

<details>
<summary><b>Which browsers are supported?</b></summary>

Recent Chrome, Edge, Firefox and Safari on desktop and mobile. Chrome and Edge
have the best support for the File System Access helpers and print layout.
IndexedDB, service workers and `contentEditable` are required.
</details>

<details>
<summary><b>Why does the build warn about <code>theme-init.js</code>?</b></summary>

It is a plain, non-module script in `public/` that runs before the bundle to
apply the saved theme. Vite cannot bundle it, so it copies the file and warns.
The behavior is intentional.
</details>

---

## Roadmap

- [ ] Subset the two variable fonts to Latin (largest first-load win)
- [ ] Automated browser tests for DOCX/XLSX round-trips and formula evaluation
- [ ] Direct PDF export without the print dialog
- [ ] Import PDF pages as images, with optional OCR
- [ ] Richer XLSX styles (fills, number formats, merged cells)
- [ ] More chart types and editable chart legends
- [ ] Optional encrypted local backups
- [ ] Split oversized editors into smaller modules
- [ ] Accessibility audit and full keyboard map for the grid

---

## Documentation

| Document | What's inside |
|---|---|
| **[ARCHITECTURE.md](docs/ARCHITECTURE.md)** | Routes, state, editors, formula engine, storage, sanitizer, service worker, security and performance |
| **[FILE_STRUCTURE.md](docs/FILE_STRUCTURE.md)** | Every file and directory, what generates it and what is ignored |
| **[UML.md](docs/UML.md)** | Component, class, sequence and state diagrams |
| **[COMPARISON.md](docs/COMPARISON.md)** | Feature matrix vs 8 tools, per-tool notes, trade-offs |
| **[BUILDING.md](docs/BUILDING.md)** | Local development, build, deploy, release and troubleshooting |
| **[CHANGELOG.md](CHANGELOG.md)** | Version history |
| **[CONTRIBUTING.md](CONTRIBUTING.md)** | Code style, invariants, PR checklist |
| **[SECURITY.md](SECURITY.md)** | Reporting and threat model |
| **[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)** | Library and font licenses |

---

## Credits

- **React**, **Vite**, **TypeScript** and **Tailwind CSS** — the UI and build.
- **JSZip** — DOCX and XLSX packaging.
- **Lucide** — icon set.
- **file-saver** — download helper.
- **Lora** and **Open Sans** — SIL Open Font License typefaces.
- Everyone who tests with awkward real-world documents and reports what breaks.

SamosaOffice is not affiliated with Google, Microsoft, OnlyOffice, LibreOffice,
Notion, Zoho, Etherpad or any browser vendor.

---

## License

**MIT** — see **[LICENSE](LICENSE)**. Third-party libraries and fonts keep their
own licenses; see **[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)**.

If you deploy your own copy, keep the MIT notice. The site is free to use.
