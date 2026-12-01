# Changelog

All notable changes to SamosaOffice are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[semantic versioning](https://semver.org/).

---

## [2.0.0] — 2026-12-01

First public release. Live at **https://samosaoffice.vercel.app**.

### Added

- **Documents editor** with File/Edit/View/Insert/Format/Tools/Help menus, a
  single formatting toolbar, page canvas and print stylesheet.
  - Styles (Normal, Heading 1–4, Quote, Code), fonts, sizes, bold, italic,
    underline, strikethrough, superscript, subscript, colors and highlights.
  - Alignment, indents, line spacing, bulleted/numbered/checklist lists.
  - Tables up to 8 × 8 with row/column editing; images with width presets and
    text wrap; links; shapes; horizontal lines; page breaks; symbols.
  - Table of contents generated from headings, live outline, find and replace,
    word count, spell check, read aloud, focus mode and zoom.
  - Page setup: A4/Letter/Legal/custom, orientation, margins, 1–3 columns,
    page border and line height.
  - Import DOCX, HTML, Markdown, TXT, RTF, PDF text, JSON and XML; export DOCX,
  HTML, Markdown, TXT and PDF (via the print dialog).
- **Spreadsheet editor** with a virtualized grid, formula bar, name box and
  cross-sheet references.
  - **84 functions** (78 worksheet functions plus IF, IFS, IFERROR, IFNA,
    SWITCH and CHOOSE), `$` anchors, ranges, operators and cycle detection.
  - Number, currency, percent, date and text formats; bold, italic, underline,
    strikethrough, colors, fills, alignment, wrap and resize.
  - Sort, filters, duplicate removal, whitespace trimming, freeze row/column,
    insert/delete rows and columns with formula reference rewriting.
  - Multiple sheets, undo/redo (80 steps), AutoSum, selection statistics and
    Excel/Google Sheets clipboard compatibility.
  - Charts (bar, line, area, pie) with PNG and SVG export.
  - Import XLSX, CSV and TSV; export XLSX, CSV, TSV and PDF (via print).
- **Document viewer** for PDF, DOCX, XLSX, CSV, TSV, Markdown, HTML, JSON, code,
  images, video and audio.
  - Sandboxed script-free previews, sheet tabs, zoom/rotate, line numbers and a
    details panel.
  - **Edit a copy** into Docs or Sheets.
- **Samosa Lens**: on-device clarity score, Flesch readability, tone, key
  topics, style signals, extractive summary, outline and smart actions.
- **Data Lens** for spreadsheets: selection statistics, column profiling,
  color scales, duplicate highlighting and quick charts.
- **Workspace**: templates, recent files, search (including document text),
  filters, list/grid views, rename, duplicate, download and delete.
- **Command palette** (`Ctrl/Cmd + K`) for commands, templates and files.
- **Settings**: theme, six accents, compact density, reduced motion, default
  font and size, autosave timing, spell check, Lens auto-open, currency,
  gridlines and delete confirmation.
- **Data & privacy**: storage estimate, persistent-storage request, JSON backup
  and restore, and a full local wipe.
- **Offline PWA**: web manifest, icons and service worker (`samosaoffice-v4`).
- **Security**: strict production CSP, allowlist HTML sanitizer, sandboxed
  viewer iframes, CSV formula-injection guard and `noopener` links.
- Full documentation: architecture, file structure, UML, comparison, build and
  deployment guide, security policy, contributing guide and third-party
  notices.
- GitHub Actions CI that installs, typechecks, builds and uploads the
  production bundle.

### Changed

- Public repository name is `samosa-office`; the product is called
  **SamosaOffice**.
- `package.json` now declares the release version `2.0.0`.
- Backups are written with `"app": "SamosaOffice"` and `"version": 2`; restore
  accepts both versioned backups and bare document arrays.

### Fixed (from earlier private builds)

- Legacy `csv` and `presentation` records are normalized into editable
  spreadsheet and document shapes instead of failing to open.
- The document canvas fits narrow screens until the user chooses a zoom level.
- Formula reference rewriting returns `#REF!` for rows or columns deleted out
  from under a formula.
- Restored HTML is re-sanitized before it is saved, so a tampered backup cannot
  inject markup.
- Large viewer previews are capped (2,000 spreadsheet rows, 20,000 code lines)
  to keep the tab responsive.
- The theme is applied before first paint, avoiding a dark-mode flash.

---

## Earlier versions

Versions before 2.0.0 were private iterations of the same suite and were never
published. The public history starts at 2.0.0.
