# Building and Releasing

Everything needed to run, verify, deploy and publish SamosaOffice.

---

## 1. Requirements

| Tool | Version | Notes |
|---|---|---|
| Node.js | 20+ (22 recommended) | CI uses 22 |
| npm | 10+ | `package-lock.json` is the source of truth |
| Git | Any recent | For cloning and releases |
| Browser | Chrome/Edge latest | Best print and storage behavior |

No global CLI is required. Vercel CLI is optional.

---

## 2. Install

```bash
git clone https://github.com/sanjay102432/samosa-office.git
cd samosa-office
npm ci
```

`npm ci` installs exactly the locked tree. Use `npm install` only when you
intend to change dependencies and commit the updated lockfile.

---

## 3. Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server at **http://localhost:5173** |
| `npm run typecheck` | `tsc --noEmit` in strict mode |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serves `dist/` for a local production check |
| `npx vite --host` | Exposes the dev server on the LAN |

There is no lint or test script in 2.0.0. CI runs typecheck and build.

---

## 4. Development notes

### Theme before first paint

`index.html` loads `public/theme-init.js` as a plain script. Vite warns that it
cannot bundle a non-module script. This is expected and intentional: the file
must run before the module graph to set `.dark` without a flash.

### CSP in development

`vite.config.js` injects the Content-Security-Policy **only for production**
(`apply: 'build'`). Vite's dev server needs inline scripts for hot reload, so a
strict CSP would break the dev experience. Production builds enforce:

```text
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:; media-src 'self' blob: data:; font-src 'self' data:;
connect-src 'self'; frame-src 'self' blob:; worker-src 'self';
object-src 'none'; base-uri 'self'; form-action 'none';
upgrade-insecure-requests
```

### Base path

`base: './'` keeps assets relative, so the build works at a domain root or in a
subdirectory. Combined with hash routing, no SPA rewrite is needed.

### Chunking

`manualChunks` splits React and JSZip. Editors, the viewer and site pages are
lazy routes, so Vite emits separate chunks automatically.

### Fonts

Lora and Open Sans are bundled from `public/fonts/`. The document print path
declares `@font-face` rules with **absolute** `/fonts/...` URLs. If you deploy
under a subdirectory, update those URLs to a relative or configured base.

### Local data

Development and production share the same IndexedDB name
(`samosa-office-db`) and settings key (`samosa-settings-v2`). Use a separate
browser profile if you do not want dev data mixed with real files.

---

## 5. Production build

```bash
npm run build
```

Expected output (hashed names vary):

```text
dist/
├── assets/
│   ├── index-*.css
│   ├── index-*.js
│   ├── react-*.js
│   ├── jszip-*.js
│   ├── DocEditor-*.js
│   ├── SheetEditor-*.js
│   ├── Viewer-*.js
│   ├── SettingsPage-*.js
│   └── … site and helper chunks
├── fonts/
├── images/
├── icons and manifest
├── index.html
├── sw.js
└── theme-init.js
```

Verify locally:

```bash
npm run preview
# open the printed URL, create a document, reload, export DOCX and XLSX
```

### Build warning

```
<script src="./theme-init.js"> in "/index.html" can't be bundled without type="module"
```

This is expected; see [Theme before first paint](#theme-before-first-paint).
It is a warning, not a failure.

---

## 6. Deploy to Vercel

The live site is **https://samosaoffice.vercel.app**.

### Dashboard

1. Push the repository to GitHub.
2. Vercel → **Add New… → Project** → import `samosa-office`.
3. Framework preset: **Vite**.
4. Root directory: `./`.
5. Build command: `npm run build`.
6. Output directory: `dist`.
7. Deploy.

Every push to `main` deploys production; pull requests get preview URLs.

### CLI

```bash
npm i -g vercel
vercel          # link and create a preview
vercel --prod   # production
```

`.vercel/project.json` contains the local project and org ids. It is ignored by
Git and must never be committed.

### Verify the deployment

```bash
curl -sI https://samosaoffice.vercel.app | head
curl -s https://samosaoffice.vercel.app | grep -o '<title>[^<]*</title>'
```

Check:

- The page loads and the landing page renders.
- `#/app` opens the workspace.
- A document saves and survives a reload.
- The service worker registers (DevTools → Application → Service Workers).
- The production CSP meta tag is present in the page source.
- DOCX and XLSX exports open in Word/Excel or LibreOffice.

---

## 7. Deploy anywhere else

The build is static. Upload the **contents** of `dist/` to Netlify, Cloudflare
Pages, GitHub Pages, S3 + CloudFront, nginx, Caddy or similar.

Requirements:

- Serve over HTTPS (localhost is exempt) so the service worker can register.
- Do not rewrite unknown paths to `index.html`; routing is in the hash.
- Keep `sw.js`, `manifest.webmanifest` and `theme-init.js` at the site root
  relative to `index.html`.
- Set a long cache for hashed `assets/*` and a short cache for `index.html` and
  `sw.js`.

Example nginx block:

```nginx
root /var/www/samosaoffice;
index index.html;

location /assets/ {
  add_header Cache-Control "public, max-age=31536000, immutable";
}

location = /index.html {
  add_header Cache-Control "no-cache";
}

location = /sw.js {
  add_header Cache-Control "no-cache";
}
```

---

## 8. Versioning

The release version lives in three visible places:

| Place | Value |
|---|---|
| `package.json` | `"version": "2.0.0"` |
| Settings → About | “SamosaOffice 2.0” |
| Backup JSON | `"version": 2` |

For a new release, update all three consistently, add a `CHANGELOG.md` entry,
and use a matching Git tag (`v2.1.0`, etc.). Backup restore accepts version 2
shapes; if the document schema changes, extend `normalizeDocument()` so older
files still open.

---

## 9. Release checklist

1. `npm ci`
2. `npm run typecheck`
3. `npm run build`
4. `npm run preview` and complete the manual smoke test in
   [CONTRIBUTING.md](../CONTRIBUTING.md#manual-smoke-test)
5. Update `CHANGELOG.md`, `package.json`, the About text and the backup version
   if needed
6. Commit and push to `main`; confirm CI is green
7. Tag: `git tag -a v2.0.0 -m "SamosaOffice 2.0.0" && git push origin v2.0.0`
8. Package the build:
   ```bash
   cd dist
   zip -r ../samosaoffice-2.0.0-dist.zip .
   cd ..
   sha256sum samosaoffice-2.0.0-dist.zip
   ```
9. Create the GitHub release, attach the ZIP, and paste the SHA-256 in the notes
10. Verify the release asset downloads, the license is detected as MIT, and the
    README renders

The 2.0.0 asset is `samosaoffice-2.0.0-dist.zip`, built from a clean
`npm run build`. It contains the web app only; there is no APK.

---

## 10. Service worker updates

`public/sw.js` uses a fixed cache name (`samosaoffice-v4`). Hashed assets are
cache-first, so a new deployment with new hashes is picked up on the next
navigation. A plain `index.html` is fetched network-first.

If you change shell files (for example add a pre-cached asset), bump the cache
name to `samosaoffice-v5` so old clients discard the previous cache. Test with
DevTools → Application → Service Workers → **Update on reload** and
**Offline**.

---

## 11. Troubleshooting

### Blank page after deploy

- Confirm `base: './'` is still set and assets load from the same directory.
- Open DevTools → Console for CSP violations.
- Check that `index.html` references `./assets/...`, not `/assets/...`, when
  deployed under a subpath.

### Service worker serves an old build

- Hard reload once, or Application → Service Workers → **Unregister**.
- Bump the cache name when shell files change.
- Confirm `sw.js` and `index.html` are served with `no-cache`.

### “Could not save” toast

- The browser may be in private mode or out of quota.
- Settings → Data & privacy shows the storage estimate.
- Request persistent storage, export a backup, and free disk space.
- IndexedDB can be blocked by enterprise policy or a third-party-cookie
  setting in some browsers.

### Fonts look wrong in printed PDFs

- Wait for the preview to finish loading fonts before printing; the print path
  awaits `document.fonts.ready`.
- If deployed under a subdirectory, fix the absolute `/fonts/...` URLs in
  `DocEditor.tsx`.

### DOCX or XLSX export will not open

- Confirm the file is a real `.docx`/`.xlsx` ZIP and not an empty blob.
- Test with a simple document first; complex tables and images are the most
  likely source of malformed XML.
- Check the console for a JSZip error.
- Compare against the known subset in
  [ARCHITECTURE.md](ARCHITECTURE.md#7-import-and-export).

### PDF text import is empty

Expected for compressed or scanned PDFs. Use the Viewer; OCR is not supported.

### Typecheck fails on a fresh clone

- Use Node 20+ and `npm ci`, not a partial install.
- Delete `node_modules` and reinstall if the lockfile changed.
- `tsconfig.json` includes only `src`; keep new application code there.

### Large file is rejected

- Editable import: 50 MB (`MAX_IMPORT_BYTES`).
- Viewer: 200 MB (`MAX_IMPORT_BYTES × 4`).
- Split the file or use a desktop tool.

### Print output includes the app chrome

- Use **File → Download PDF** / **Print**, which applies the print stylesheet.
- Do not print the browser page directly from another route.

---

## 12. Repository hygiene

Never commit:

- `node_modules/`, `dist/`, `release/`
- `.vercel/` (project and org ids)
- `.env` files
- `prompt.txt` or other internal notes
- logs, editor folders, OS metadata

Run before pushing:

```bash
git status --short
git ls-files | grep -E '(^|/)(node_modules|dist|\.vercel|\.env|prompt\.txt)'
```

Both should be clean (the second prints nothing).
