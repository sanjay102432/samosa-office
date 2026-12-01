# File Structure

Every tracked file in the repository, what it contains, and why it exists.
Sizes are approximate and taken from the 2.0.0 source tree.

---

## Top level

```text
samosa-office/
├── .figma/                       # Figma Make support files
├── .github/workflows/ci.yml      # CI: install, typecheck, build, artifact
├── docs/                         # long-form documentation and images
├── public/                       # static files copied as-is to dist/
├── src/                          # application source
├── .gitattributes                # LF normalization and binary rules
├── .gitignore                    # dependencies, build output, local state
├── CHANGELOG.md                  # release history
├── CONTRIBUTING.md               # contribution rules and PR checklist
├── LICENSE                       # MIT
├── README.md                     # project overview and documentation index
├── SECURITY.md                   # reporting and threat model
├── THIRD_PARTY_NOTICES.md        # library and font licenses
├── index.html                    # Vite entry document
├── package.json                  # scripts, dependencies, version 2.0.0
├── package-lock.json             # exact resolved dependency tree
├── tsconfig.json                 # strict TypeScript configuration
└── vite.config.js                # CSP injection, chunks, base path
```

---

## `.figma/`

| File | Purpose |
|---|---|
| `README.md` | Explains that Figma Make and Code Layers reuse this directory |
| `make/install` | Installs dependencies for a Figma preview |
| `make/dev` | Starts the development server with the expected host/port |
| `make/deploy` | Builds `dist/` and deploys through the Figma CLI |
| `make/deploy-preview` | Builds and deploys a preview |
| `make/deploy.json` | Declares the static adapter |
| `make/mise.toml` | Tool versions for the Figma environment |
| `make/site.json` | Site metadata used by Figma Make |

`.figma/design-context/` is generated locally and ignored.

---

## `.github/workflows/ci.yml`

Runs on pushes and pull requests to `main`, plus manual dispatch:

1. Checkout.
2. Node.js 22 with npm cache.
3. `npm ci`.
4. `npm run typecheck`.
5. `npm run build`.
6. Print the bundle size and the 20 largest files.
7. Upload `dist/` as `samosaoffice-dist` for 14 days.

Permissions are read-only and concurrent runs for the same ref are cancelled.

---

## `docs/`

| File | Contents |
|---|---|
| `ARCHITECTURE.md` | Runtime model, state, editors, converters, viewer, sanitizer, security, PWA, limits |
| `FILE_STRUCTURE.md` | This file |
| `UML.md` | Component, class, sequence and state diagrams |
| `COMPARISON.md` | Feature matrix and per-tool notes against eight products |
| `BUILDING.md` | Local setup, build, deploy, release, troubleshooting |
| `images/logo.png` | 256 px logo used in the README header |
| `images/banner.svg` | 1280 × 320 repository banner |
| `images/screenshot-desktop.png` | Real workspace screenshot (Chrome, dark) |
| `images/screenshot-landing.png` | Real landing page screenshot |
| `images/screenshot-mobile.png` | Real 500 px compact screenshot |

The screenshots are captures of **https://samosaoffice.vercel.app**, not
mockups.

---

## `public/`

Files here are copied to `dist/` unchanged. Vite does not hash or rewrite them,
so service-worker paths and the manifest stay stable.

| File | Size | Purpose |
|---|---:|---|
| `manifest.webmanifest` | 551 B | Name, start URL `./#/app`, standalone display, theme colors, icons |
| `sw.js` | 1.6 KB | App-shell cache `samosaoffice-v4`; network-first pages, cache-first assets |
| `theme-init.js` | 471 B | Applies the saved theme before first paint |
| `icon.svg` | 466 B | Scalable logo/favicon |
| `icon-192.png` | 15.9 KB | PWA icon |
| `icon-512.png` | 63.7 KB | PWA icon, maskable |
| `apple-touch-icon.png` | 15.0 KB | iOS home-screen icon |
| `fonts/Lora-Variable.ttf` | 212 KB | Serif document font |
| `fonts/Lora-OFL.txt` | 4.4 KB | SIL OFL 1.1 text |
| `fonts/OpenSans-Variable.ttf` | 533 KB | UI/document sans font |
| `fonts/OpenSans-OFL.txt` | 4.4 KB | SIL OFL 1.1 text |
| `images/samosaoffice-hero.webp` | 54 KB | Landing hero (preferred) |
| `images/samosaoffice-hero.jpg` | 83 KB | Landing hero fallback and Open Graph image |

---

## `src/` — entry and shared

| File | Size | Responsibility |
|---|---:|---|
| `main.tsx` | 448 B | React root; production-only service-worker registration |
| `App.tsx` | 2.1 KB | Providers, route table, page titles, lazy pages, not-found |
| `types.ts` | 2.6 KB | Document, page, sheet, cell, style, slide and legacy types |
| `vite-env.d.ts` | 39 B | Vite client types |
| `index.css` | 76 KB | Design system: tokens, light/dark themes, layout, editors, print |
| `app/router.ts` | 607 B | Hash router (`currentPath`, `navigate`, `useRoute`) |
| `app/store.tsx` | 5.0 KB | Global context: settings, docs, toasts, commands, palette |

---

## `src/components/`

| File | Size | Responsibility |
|---|---:|---|
| `Brand.tsx` | 2.7 KB | `LogoMark`, `Wordmark`, GitHub/LinkedIn SVGs, contact constants |
| `CommandPalette.tsx` | 6.5 KB | Fuzzy search across commands, templates and files; keyboard control |
| `Toasts.tsx` | 664 B | Renders and dismisses stacked toasts |
| `ui.tsx` | 5.5 KB | `ToolButton`, `Popover`, `Switch`, `Modal`, `MenuBar` and menu types |

---

## `src/lib/`

| File | Size | Responsibility |
|---|---:|---|
| `documents.ts` | 9.2 KB | Default page setup, sheet helpers, `normalizeDocument`, templates |
| `docx.ts` | 17.4 KB | DOCX reader/writer, PDF text extraction, WordprocessingML helpers |
| `files.ts` | 3.6 KB | Downloads, safe names, CSV parse/serialize, limits, picker, IDs |
| `formula.ts` | 27.8 KB | Tokenizer, parser, evaluator, function table, formatting, ref shifting |
| `lens.ts` | 7.5 KB | Readability, clarity, tone, keywords, summary, column profiles |
| `sanitize.ts` | 8.0 KB | Allowlist sanitizer and text/HTML/Markdown conversion |
| `settings.ts` | 3.0 KB | Settings shape, defaults, accents, fonts, apply and persist |
| `storage.ts` | 2.4 KB | IndexedDB CRUD, storage estimate, persistence request |
| `xlsx.ts` | 8.1 KB | XLSX reader/writer with JSZip |

### `lib/documents.ts`

- `DEFAULT_PAGE` (A4, portrait, normal margins, one column, 1.6 line height).
- `emptySheet`, `sheetFromMatrix`, `sheetToMatrix`.
- `newTextDocument`, `newSpreadsheet`.
- `normalizeDocument` for legacy `csv`/`presentation` records.
- `TEMPLATES`: five documents and four spreadsheets with formulas/styles.

### `lib/docx.ts`

- `readDocxAsHTML(file)` — unzip and walk `word/document.xml`.
- `exportDocx(html, page)` — build a minimal WordprocessingML package.
- `readPDFAsHTML(file)` — best-effort `BT`/`ET` text extraction.
- Internal helpers: run formatting, paragraph XML, tables, lists, colors,
  page size/orientation/margins/borders.

### `lib/formula.ts`

- `FormulaError`, `isError`, `Scalar`, `ERR` factories.
- `colName`, `colIndex`, `cellKey`, `cellLabel`, `parseCellLabel`.
- `toNumber`, `dateToSerial`, `serialToDate`.
- 78 worksheet functions plus six control-flow functions.
- `FUNCTION_NAMES`, `EvalContext`, `evaluateFormula`, `rawToScalar`,
  `createCalculator`, `formatValue`, `shiftFormula`.

### `lib/lens.ts`

- `TextInsights`, `analyzeText`, `splitSentences`, `summarize`.
- `formatMinutes`, `ColumnProfile`, `profileColumns`.
- Lexicons for positive/negative tone and a stopword set.

### `lib/sanitize.ts`

- `sanitizeHTML` (allowlist tags, attributes and CSS properties).
- `escapeHTML`, `htmlToText`, `textToHTML`, `markdownToHTML`,
  `htmlToMarkdown`.

### `lib/files.ts`

- `downloadFile` (object URL + `<a download>`).
- `safeFileName`, `baseName`, `extensionOf`, `formatBytes`.
- `detectDelimiter`, `parseCSV`, `toCSV` (with formula-injection guard).
- `readAsDataURL`, `MAX_IMPORT_BYTES`, `pickFile`, `uid`.

---

## `src/site/`

| File | Size | Responsibility |
|---|---:|---|
| `Landing.tsx` | 10.4 KB | Hero, product cards, Lens section, feature grid, privacy, CTA |
| `Guide.tsx` | 15.8 KB | Twelve-section user manual, formula table, shortcuts |
| `Faq.tsx` | 4.5 KB | Searchable 15-question FAQ |
| `Contact.tsx` | 2.4 KB | GitHub/LinkedIn cards and contact topics |
| `SiteLayout.tsx` | 4.3 KB | Shared header, navigation, theme toggle, footer |

---

## `src/workspace/`

| File | Size | Responsibility |
|---|---:|---|
| `Workspace.tsx` | 2.4 KB | Workspace route switch and lazy editor loading |
| `Dashboard.tsx` | 13.2 KB | Greeting, templates, search/filter/sort, recent files, import |
| `AppTopBar.tsx` | 2.0 KB | Wordmark, search, Home/Viewer/Settings tabs, palette/help/theme |
| `SettingsPage.tsx` | 11.3 KB | Five settings sections, storage meter, backup/restore/wipe |
| `importers.ts` | 2.5 KB | Extension dispatch and document/list constants |

### `workspace/doc/`

| File | Size | Responsibility |
|---|---:|---|
| `DocEditor.tsx` | 49.9 KB | Menus, toolbar, page canvas, autosave, print, export, modals, Lens |
| `editorDom.ts` | 7.2 KB | Selection save/restore, font sizes, colors, tables, TOC, find, symbols |
| `FindReplace.tsx` | 3.9 KB | Match highlighting, replace one/all, case/whole-word |
| `LensPanel.tsx` | 6.8 KB | Clarity ring, metrics, signals, topics, summary, outline, actions |

### `workspace/sheet/`

| File | Size | Responsibility |
|---|---:|---|
| `SheetEditor.tsx` | 59.7 KB | Virtual grid, selection, editing, formulas, menus, charts, Data Lens |
| `sheetOps.ts` | 5.3 KB | Rectangles, raw values, styles, row/col remapping, sort, clipboard |
| `Chart.tsx` | 5.6 KB | SVG bar, line, area and pie rendering with a shared palette |

### `workspace/viewer/`

| File | Size | Responsibility |
|---|---:|---|
| `Viewer.tsx` | 13.8 KB | File tabs, preview preparation, sandboxed frames, zoom/rotate, details |

---

## Generated and ignored

| Path | Why ignored |
|---|---|
| `node_modules/` | Installed dependencies |
| `dist/` | Production build output |
| `.vercel/` | Local project/org IDs (`project.json`) |
| `.env`, `.env.*` | Local secrets, if any |
| `release/` | Packaged release ZIPs |
| `*.log`, `logs/` | Runtime noise |
| `.vite/`, `*.tsbuildinfo` | Build caches |
| `.figma/design-context/` | Generated Figma context |
| `.plugins/`, `.opencode-skills/` | Local agent tooling |
| `.DS_Store`, `Thumbs.db` | OS metadata |

The repository never contains `.vercel/project.json`, `node_modules/`, `dist/`
or the internal `prompt.txt` used during development.

---

## Invariants

1. `public/` paths are stable; the manifest and service worker depend on them.
2. Only `src/` is type-checked (`tsconfig.json` includes `src`).
3. `index.css` is the single styling system; components use its classes and
   variables.
4. Every stored document must remain readable by `normalizeDocument`.
5. `docs/images/` files are real captures or original artwork, not third-party
   screenshots.
6. Text files are UTF-8 without a BOM and use LF endings via `.gitattributes`.
