export function downloadFile(content: string | Blob, filename: string, mimeType = 'application/octet-stream'): void {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeFileName(filename);
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function safeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120) || 'untitled';
}

export const baseName = (name: string) => name.replace(/\.[^.]+$/, '') || 'Untitled';
export const extensionOf = (name: string) => name.split('.').pop()?.toLowerCase() ?? '';

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) { value /= 1024; i++; }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[i]}`;
}

export function detectDelimiter(text: string): string {
  const sample = text.split(/\r?\n/).slice(0, 5).join('\n');
  const candidates = [',', '\t', ';', '|'];
  return candidates.map(d => ({ d, n: sample.split(d).length })).sort((a, b) => b.n - a.n)[0].d;
}

export function parseCSV(text: string, delimiter = detectDelimiter(text)): string[][] {
  const lines: string[][] = [];
  let line: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field === '') quoted = true;
    else if (ch === delimiter) { line.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      line.push(field); lines.push(line); line = []; field = '';
    } else field += ch;
  }
  if (field || line.length) { line.push(field); lines.push(line); }
  while (lines.length && lines[lines.length - 1].every(v => v === '')) lines.pop();
  return lines;
}

export function toCSV(rows: string[][], delimiter = ','): string {
  const escape = (v: string) => (/[",\n\r\t;]/.test(v) || v.includes(delimiter) ? `"${v.replace(/"/g, '""')}"` : v);
  // Prevent spreadsheet formula injection when the CSV is opened elsewhere.
  const guard = (v: string) => (/^[=+\-@]/.test(v) && !/^[-+]?\d/.test(v) ? `'${v}` : v);
  return rows.map(row => row.map(v => escape(guard(v))).join(delimiter)).join('\r\n');
}

export function readAsDataURL(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export const MAX_IMPORT_BYTES = 50 * 1024 * 1024;

export function pickFile(accept: string): Promise<File | null> {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
}

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`);
