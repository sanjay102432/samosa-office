# Security Policy

SamosaOffice is a client-side web suite. It has no backend, no accounts and no
file storage outside the browser, which removes most of the usual attack
surface. Reports are still welcome.

---

## Supported versions

| Version | Supported |
|---|---|
| **2.0.x** | Yes |
| Earlier private builds | No |

Only the deployed site at **https://samosaoffice.vercel.app** and the latest
release are supported.

---

## Reporting a vulnerability

**Please do not open a public issue for a security problem.**

Use GitHub's private reporting:

1. Open the repository's **Security** tab.
2. Choose **Report a vulnerability**.
3. Describe the issue, affected version and reproduction steps.

If private reporting is unavailable, contact the maintainer through the GitHub
profile linked on the repository and ask for a private channel.

### What to include

- Affected URL/version and browser.
- Impact: data exposure, code execution, denial of service, etc.
- Reproduction steps or a proof of concept.
- Whether it needs a malicious file, a malicious site, or a compromised
  dependency.
- A suggested fix, if you have one.

### What to expect

- Acknowledgement within a reasonable time.
- A fix in the next deployment for confirmed issues.
- Credit in the release notes if you want it.

Please allow time for a fix before public disclosure.

---

## Threat model

### Design properties

- Documents and spreadsheets are stored **in IndexedDB** on the user's device.
  Viewer files stay in memory as `File`/`Blob` objects and object URLs.
- There is no upload endpoint, no account, no cloud sync and no share links.
- No analytics, crash reporting, ad SDK, cookies or user accounts.
- Production builds inject a strict Content Security Policy via
  `vite.config.js`:
  `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';
  img-src 'self' data: blob:; media-src 'self' blob: data:;
  font-src 'self' data:; connect-src 'self'; frame-src 'self' blob:;
  worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'`.
- Imported, pasted and restored HTML passes through an allowlist sanitizer
  (`src/lib/sanitize.ts`) before display or saving.
- HTML-ish viewer previews run in an iframe with `sandbox=""` and a
  `default-src 'none'` CSP, so scripts, forms and external resources are
  blocked.
- The service worker caches the app shell and hashed assets only; it never
  caches user documents.

### In scope

- Cross-site scripting (XSS) through imported DOCX/XLSX/HTML/Markdown/CSV
  content, document names, backup JSON or URL parameters.
- Sanitizer bypasses: a tag, attribute, URL scheme, CSS value or comment that
  survives cleaning and executes.
- Sandbox escape from the viewer iframe, or a preview that can load network
  resources or submit forms.
- Service-worker cache poisoning, scope escalation or serving stale/malicious
  assets.
- Prototype pollution or unsafe deserialization in the app or bundled
  libraries, especially backup restore and Office XML parsing.
- Formula-injection issues that survive CSV export and execute when opened in
  another spreadsheet application.
- Denial of service that is remotely triggerable without a local file (for
  example a crafted hash route causing an infinite loop).
- Dependency vulnerabilities that are reachable in the shipped bundle.
- Privacy regressions: any code path that sends file data or derived content
  off-device.

### Out of scope

- Vulnerabilities in the user's browser, React, Vite, JSZip, Lucide,
  file-saver or Tailwind that are not reachable in this app — report those
  upstream first.
- A malicious file crashing the user's own tab (local denial of service) unless
  it is remotely triggerable or persistent.
- Quality or fidelity differences in DOCX/XLSX import and export; these are
  documented limitations, not security bugs.
- Loss of data after the user clears site data, uses private browsing, or
  declines persistent storage.
- Malware already present on the user's device.
- Vercel platform vulnerabilities — report those to Vercel.

---

## Handling of user files

- The file picker and drag-and-drop API give the app read access only to the
  files the user selects.
- Editable imports are capped at 50 MB; viewer files at 200 MB; the viewer
  accepts at most 20 files at once.
- Viewer object URLs are scoped to the page and revoked when a tab closes or the
  viewer unmounts.
- DOCX and XLSX files are unpacked with JSZip **in the browser**; nothing is
  sent to a converter service.
- HTML from DOCX, Markdown, HTML and backups is sanitized before it reaches the
  editor DOM.
- CSV export prefixes risky `=`, `+`, `-` and `@` values with an apostrophe to
  reduce formula injection in Excel, Google Sheets and LibreOffice.
- No file names, sizes or contents are logged or transmitted.

---

## Data storage and loss

- Files live in IndexedDB database `samosa-office-db`. Settings live in
  `localStorage` under `samosa-settings-v2`.
- Data is **not encrypted at rest** beyond the browser's own profile
  protection. Anyone with access to the unlocked browser profile can read it.
- Clearing site data, using private browsing, or evicting storage can delete
  files. Settings → Data & privacy can request persistent storage and export a
  JSON backup.
- Backups are plain JSON and contain document content. Treat them as sensitive.

---

## Dependency hygiene

- `package-lock.json` pins exact versions.
- CI runs `npm ci`, typechecks and builds on every push.
- Dependabot or manual review should be used for security updates.
- Keep React, Vite and JSZip current; Office parsing is the highest-risk area.
- The production bundle has no runtime third-party requests, so a compromised
  CDN cannot inject code.

---

## Safe harbour

We will not pursue legal action against researchers who act in good faith,
avoid privacy violations and data destruction, and give us reasonable time to
fix an issue before disclosure.

Thank you for helping keep SamosaOffice users safe.
