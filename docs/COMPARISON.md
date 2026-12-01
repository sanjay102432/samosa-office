# Comparison

How SamosaOffice compares with eight well-known document tools. This is a
product comparison, not a benchmark.

> **Method.** Capabilities are taken from SamosaOffice's source and build, and
> from each vendor's public documentation and typical free tier as of December
> 2026. Vendors change limits and plans often; verify anything important on their
> site. No timing or quality benchmark was run.

---

## Feature matrix

| | **SamosaOffice** | Google Docs/Sheets | Microsoft 365 web | OnlyOffice | LibreOffice | Notion | Zoho Office | Etherpad | CryptPad |
|---|---|---|---|---|---|---|---|---|---|
| **Runs fully on your device** | **Yes** | No | No | Self-host | **Yes (desktop)** | No | No | Self-host | No (E2E cloud) |
| **Account required** | **No** | Yes | Yes | Self-host | No | Yes | Yes | No | Optional |
| **Local storage by default** | **Yes (IndexedDB)** | No | No | Self-host DB | **Yes** | No | No | Self-host | No |
| **Docs + sheets in one app** | **Yes** | Yes | Yes | Yes | Yes | Partial | Yes | No | Yes |
| **Real-time collaboration** | **No** | Yes | Yes | Yes | No | Yes | Yes | Yes | Yes |
| **Offline editing** | **Yes (PWA)** | Partial | Partial | Self-host | **Yes** | Partial | Partial | Self-host | Partial |
| **DOCX import** | **Yes (subset)** | Yes | Yes | Yes | Yes | Import only | Yes | No | Yes |
| **DOCX export** | **Yes (subset)** | Yes | Yes | Yes | Yes | No | Yes | No | Yes |
| **XLSX import** | **Yes (subset)** | Yes | Yes | Yes | Yes | No | Yes | No | Yes |
| **XLSX export** | **Yes (subset)** | Yes | Yes | Yes | Yes | No | Yes | No | Yes |
| **Formula breadth** | **84 functions** | Hundreds | Hundreds | Hundreds | Hundreds | Basic | Hundreds | None | Basic |
| **Charts** | **Bar/line/area/pie** | Many | Many | Many | Many | Basic | Many | No | No |
| **File viewer (PDF/Office/media)** | **Yes** | Partial | Partial | Partial | No | No | Partial | No | Partial |
| **On-device text analysis** | **Yes (Lens)** | No | Partial | No | No | No | No | No | No |
| **No analytics by default** | **Yes** | No | No | Self-host | **Yes** | No | No | Self-host | **Yes** |
| **Open source** | **Yes, MIT** | No | No | **Yes, AGPL** | **Yes, MPL** | No | No | **Yes, Apache** | **Yes, AGPL** |
| **Price** | **Free** | Freemium | Subscription | Free/paid | Free | Freemium | Freemium | Free | Freemium |

Legend: **bold** marks a notable advantage for that row. "Self-host" means the
capability exists only when you run the server yourself.

---

## Per-tool notes

### Google Docs / Sheets

- **Strength:** best-in-class real-time collaboration, comments, version
  history, cloud sync and mobile apps.
- **Weakness for this use case:** everything is uploaded to Google; the free tier
  is tied to a Google account; offline mode is partial and browser-specific.
- **SamosaOffice difference:** no account and no upload, but no collaboration,
  comments, revision history or cloud file picker.

### Microsoft 365 web

- **Strength:** the highest DOCX/XLSX fidelity, plus Teams integration and
  enterprise controls.
- **Weakness:** subscription, account, OneDrive storage and telemetry.
- **SamosaOffice difference:** free and local, but imports and exports only a
  subset of Office formatting and has no macros, pivot tables or co-authoring.

### OnlyOffice

- **Strength:** very good Office compatibility, collaborative editing, and a
  self-hostable Community Edition.
- **Weakness:** running it yourself means a server, database, document server
  and maintenance; the hosted version is a cloud service.
- **SamosaOffice difference:** zero infrastructure and no server data at rest,
  at the cost of fidelity and collaboration.

### LibreOffice

- **Strength:** free, open source, offline, extremely broad format support and a
  desktop install.
- **Weakness:** heavyweight install, desktop-only, and no browser/PWA workflow.
  Collabora Online adds the browser layer but needs a server.
- **SamosaOffice difference:** opens in a tab, installs as a PWA, and syncs
  nothing; LibreOffice is the better choice for complex documents.

### Notion

- **Strength:** excellent notes/database/wiki hybrid with collaboration and
  templates.
- **Weakness:** not a DOCX/XLSX editor; documents are blocks in a proprietary
  cloud workspace.
- **SamosaOffice difference:** familiar word-processor and spreadsheet models,
  real Office file import/export, and local storage.

### Zoho Office

- **Strength:** broad suite, collaboration, integrations and a generous free
  tier for individuals.
- **Weakness:** cloud account, uploads, and a larger product surface.
- **SamosaOffice difference:** smaller and local, with no sign-up and no sync.

### Etherpad

- **Strength:** open-source, real-time collaborative plain-text editing; easy to
  self-host.
- **Weakness:** plain text only — no rich formatting, tables, formulas or file
  formats.
- **SamosaOffice difference:** rich documents and spreadsheets, but single-user
  and local.

### CryptPad

- **Strength:** open-source, end-to-end encrypted collaboration in the browser,
  including docs, sheets and slides.
- **Weakness:** still a cloud service (encrypted, but hosted); collaboration and
  accounts add complexity.
- **SamosaOffice difference:** no server at all and no encryption layer to
  manage; data never leaves the device. CryptPad is stronger for private
  collaboration.

---

## Where SamosaOffice wins

1. **No upload, provably.** There is no backend and no upload code. DevTools →
   Network shows only the static app load.
2. **No account or quota.** Open the URL and work. No trials, ads or seat
   limits.
3. **Local persistence with an exit.** IndexedDB keeps files between visits and
   a single JSON backup moves them.
4. **Four tools in one shell.** Docs, Sheets, Viewer and Lens share navigation,
   settings and the command palette.
5. **Genuinely local analysis.** Lens is statistics, not a cloud AI call, so it
   works offline and cannot leak text.
6. **Small and auditable.** About 5,600 lines of TypeScript and CSS under MIT.

---

## Where SamosaOffice loses

1. **No collaboration.** No comments, presence, sharing links or revision
   history.
2. **No sync.** Files are per browser and per device.
3. **Subset Office fidelity.** Complex DOCX layouts, tracked changes, comments,
   charts, macros and embedded objects are lost. XLSX support covers values,
   formulas, sheet names, widths and bold text more than full styling.
4. **No direct PDF writer.** PDF export uses the browser print dialog; PDF
   import is best-effort text extraction without OCR.
5. **Device-bound limits.** 50 MB editable imports, 200 MB viewer files, 2,000
   viewer rows and 20,000 code lines.
6. **Not an Excel engine.** No pivot tables, macros, array formulas, external
   connections or iterative calculation.

---

## Choose by need

| Need | Best fit |
|---|---|
| Private writing and budgeting with no sign-up | **SamosaOffice** |
| Co-editing a document with a team now | Google Docs/Sheets, Microsoft 365 or OnlyOffice |
| Pixel-perfect DOCX/XLSX round-trip | Microsoft 365 or LibreOffice |
| Self-hosted Office suite with collaboration | OnlyOffice or Collabora Online |
| End-to-end encrypted collaboration | CryptPad |
| Notes, databases and wikis | Notion |
| Zero-install file preview | **SamosaOffice Viewer** or the browser |
| Offline desktop office suite | LibreOffice |

---

## Trade-off summary

SamosaOffice deliberately trades **collaboration, sync and Office fidelity** for
**privacy, zero setup and local ownership**. If your work needs shared editing or
complex Word/Excel features, use a cloud suite or LibreOffice. If your priority
is keeping the file on your machine and opening it in a tab, SamosaOffice is
built for that.

---

## Trademarks

Google Docs, Google Sheets, Microsoft 365, Microsoft Word, Microsoft Excel,
OnlyOffice, LibreOffice, Collabora Online, Notion, Zoho, Etherpad, CryptPad,
Chrome, Edge, Firefox and Safari are trademarks of their respective owners.
SamosaOffice is not affiliated with or endorsed by any of them.
