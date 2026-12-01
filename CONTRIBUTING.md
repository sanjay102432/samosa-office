# Contributing to SamosaOffice

Thanks for taking the time to improve SamosaOffice. This guide explains how the
project is organized, which rules are non-negotiable, and what a good pull
request looks like.

---

## Ground rules

SamosaOffice is **local-first by design**. Contributions must not add:

- uploads, a backend, accounts, cloud sync or share links;
- analytics, telemetry, crash reporting, ads or tracking pixels;
- runtime requests to third-party services;
- a framework that ships files or identifiers off-device.

If a feature needs a server, it belongs in a fork, not in this repository.

Other invariants:

1. **Sanitize before display and before save.** HTML from imports, paste,
   restore and document content must pass through `sanitizeHTML()`.
2. **Do not widen the sanitizer casually.** New tags, attributes or CSS
   properties need a security rationale in the pull request.
3. **Keep viewer previews sandboxed.** HTML-ish previews use `sandbox=""` and a
   `default-src 'none'` CSP. Do not add `allow-scripts`.
4. **Guard CSV exports.** `toCSV()` prefixes risky formula-leading values; do
   not remove that behavior.
5. **Links keep `rel="noopener noreferrer"`** and unsafe schemes stay rejected.
6. **No new runtime network calls.** Fonts, icons and libraries are bundled.
7. **Respect the storage contract.** Documents are stored whole in IndexedDB.
   If you change a saved shape, update `normalizeDocument()` and the backup
   restore path so older files keep opening.
8. **Formulas must terminate.** Preserve memoization and the `#CIRC!` guard.

---

## Development setup

Requirements: Node.js 20+ (22 recommended) and npm.

```bash
git clone https://github.com/sanjay102432/samosa-office.git
cd samosa-office
npm ci
npm run dev        # http://localhost:5173
```

Useful commands:

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server with hot reload |
| `npm run typecheck` | `tsc --noEmit` in strict mode |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |

There is no unit-test runner yet. Before opening a pull request, run
`npm run typecheck` and `npm run build`, then exercise the affected flow in a
browser. The manual smoke list is below.

---

## Project layout

| Path | Purpose |
|---|---|
| `src/App.tsx` | Providers, hash routes, page titles |
| `src/app/` | Global store and router |
| `src/site/` | Landing, guide, FAQ, contact |
| `src/workspace/` | Dashboard, editors, viewer, settings |
| `src/components/` | Shared UI, command palette, toasts, brand |
| `src/lib/` | Storage, documents, DOCX, XLSX, formulas, Lens, sanitizer, files, settings |
| `public/` | Fonts, images, icons, manifest, service worker, theme bootstrap |
| `docs/` | Long-form documentation and screenshots |

Detailed references: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and
[docs/FILE_STRUCTURE.md](docs/FILE_STRUCTURE.md).

---

## Code style

- TypeScript is **strict**. Avoid `any`; prefer the types in `src/types.ts` and
  narrow with guards.
- Use function components and hooks. No class components.
- Keep components focused; move pure logic into `src/lib/` or `sheetOps.ts`.
- Reuse the existing primitives in `components/ui.tsx` (ToolButton, Popover,
  Switch, Modal, MenuBar) before adding new ones.
- Use the CSS variables and classes in `src/index.css`; do not introduce a
  second styling system.
- Icons come from `lucide-react`. Do not add an icon package.
- The UI is written in **sentence case** and uses plain, direct language.
- Accessibility: every icon-only button needs `aria-label`; dialogs need
  `role="dialog"`/`aria-modal`; toggles need `aria-expanded` or `aria-pressed`.
- Prettier is not enforced, but match the surrounding two-space indentation,
  single quotes, trailing commas and 120-column soft limit.
- Files are UTF-8 without a BOM and use LF line endings (see `.gitattributes`).

---

## Changing the formula engine

`src/lib/formula.ts` contains a tokenizer, parser, evaluator and function table.

- Add worksheet functions to the `FUNCTIONS` object; `FUNCTION_NAMES` updates
  automatically.
- Control-flow functions (`IF`, `IFS`, `IFERROR`, `IFNA`, `SWITCH`, `CHOOSE`)
  are handled in the evaluator and must stay listed in `FUNCTION_NAMES`.
- Return `FormulaError` values (`ERR.div()`, `ERR.value()`, …), not exceptions,
  for expected spreadsheet errors.
- Keep evaluation free of side effects; the calculator memoizes by
  `sheetId|row:col`.
- If you add reference syntax, update `shiftFormula()` as well.
- Add a short note to the formula table in `src/site/Guide.tsx` when the
  supported set changes.

---

## Changing imports or exports

- DOCX lives in `src/lib/docx.ts`; XLSX in `src/lib/xlsx.ts`.
- Parsers must tolerate malformed input and throw a readable `Error`, which the
  UI surfaces as a toast.
- Never interpolate untrusted values into XML without escaping (`xmlEscape`,
  `x()`).
- Keep the 50 MB editable-import cap in `MAX_IMPORT_BYTES`.
- Exported files must open in Word/Excel/LibreOffice. Check at least one
  round-trip by hand.
- Document any loss of fidelity in the pull request and, if user-visible, in
  the limitations section of the README.

---

## Security checklist

Before submitting, confirm:

- [ ] No new network requests at runtime.
- [ ] All HTML entering the DOM is sanitized.
- [ ] New iframes are sandboxed with scripts disabled.
- [ ] New links validate their scheme and use `noopener noreferrer`.
- [ ] No secrets, tokens, `.env` files or `.vercel/project.json` are staged.
- [ ] Dependencies are necessary and have a compatible license.
- [ ] `npm audit` has no newly introduced high/critical issue reachable in the
      bundle.

Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).
Do not open a public issue for them.

---

## Manual smoke test

Run through the flows your change touches:

1. **Dashboard** — create a blank document and a blank spreadsheet; rename,
   duplicate, download and delete one.
2. **Docs** — type, format, insert a table and an image, find/replace, export
   DOCX, print to PDF, reload and confirm autosave.
3. **Sheets** — enter values and a formula, use a cross-sheet reference, sort,
   filter, insert a row, undo/redo, export XLSX and CSV.
4. **Viewer** — open a PDF, a DOCX, an XLSX, an image and a code file; check the
   details panel and **Edit a copy**.
5. **Lens** — open it in a document; check clarity, keywords and summary.
6. **Settings** — switch theme and accent, request persistence, backup, wipe,
   restore.
7. **Offline** — build, preview, load once, go offline, reload.
8. **Narrow screen** — check the dashboard, editor toolbar and viewer at 500 px.

---

## Commit and pull request

- Write imperative, scoped commit subjects, for example:
  `formula: fix absolute references after column insert`.
- Keep pull requests focused. Separate refactors from behavior changes.
- Describe **what changed, why, and how you tested it**. Include before/after
  screenshots for UI changes.
- Note any user-visible limitation or migration.
- Update `CHANGELOG.md` under an **Unreleased** heading if the change is notable.
- Link the issue the pull request closes, if any.

CI must pass (`npm ci`, typecheck, build). A maintainer will review for the
invariants above before merging.

---

## License

By contributing, you agree that your contribution is licensed under the
project's **MIT** license and that you have the right to submit it.
