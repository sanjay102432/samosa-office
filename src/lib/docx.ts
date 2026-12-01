import JSZip from 'jszip';
import { escapeHTML, sanitizeHTML } from './sanitize';

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const child = (el: Element, tag: string) => Array.from(el.children).find(c => c.localName === tag);
const attr = (el: Element | undefined, name: string) => el?.getAttributeNS(W, name) ?? el?.getAttribute(`w:${name}`) ?? null;

function runToHTML(run: Element): string {
  const props = child(run, 'rPr');
  let html = '';
  for (const node of Array.from(run.children)) {
    if (node.localName === 't') html += escapeHTML(node.textContent ?? '');
    else if (node.localName === 'tab') html += '&emsp;';
    else if (node.localName === 'br') html += attr(node, 'type') === 'page' ? '<hr class="page-break">' : '<br>';
  }
  if (!html || !props) return html;
  const on = (tag: string) => { const el = child(props, tag); return el && attr(el, 'val') !== 'false' && attr(el, 'val') !== '0'; };
  if (on('b')) html = `<strong>${html}</strong>`;
  if (on('i')) html = `<em>${html}</em>`;
  if (child(props, 'u') && attr(child(props, 'u'), 'val') !== 'none') html = `<u>${html}</u>`;
  if (on('strike')) html = `<s>${html}</s>`;
  const va = attr(child(props, 'vertAlign'), 'val');
  if (va === 'superscript') html = `<sup>${html}</sup>`;
  if (va === 'subscript') html = `<sub>${html}</sub>`;
  const styles: string[] = [];
  const color = attr(child(props, 'color'), 'val');
  if (color && /^[0-9a-f]{6}$/i.test(color)) styles.push(`color: #${color}`);
  const size = attr(child(props, 'sz'), 'val');
  if (size && Number(size) !== 22 && Number(size) !== 24) styles.push(`font-size: ${Number(size) / 2}pt`);
  const highlight = attr(child(props, 'highlight'), 'val');
  if (highlight && /^[a-z]+$/i.test(highlight) && highlight !== 'none') styles.push(`background-color: ${highlight}`);
  return styles.length ? `<span style="${styles.join('; ')}">${html}</span>` : html;
}

function paragraphContent(p: Element): string {
  return Array.from(p.children).map(node => {
    if (node.localName === 'r') return runToHTML(node);
    if (node.localName === 'hyperlink') return Array.from(node.children).filter(c => c.localName === 'r').map(runToHTML).join('');
    if (node.localName === 'ins' || node.localName === 'smartTag') return Array.from(node.children).filter(c => c.localName === 'r').map(runToHTML).join('');
    return '';
  }).join('');
}

export async function readDocxAsHTML(file: Blob): Promise<string> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const entry = zip.file('word/document.xml');
  if (!entry) throw new Error('This DOCX file does not contain a main document.');
  const xml = new DOMParser().parseFromString(await entry.async('text'), 'application/xml');
  if (xml.querySelector('parsererror')) throw new Error('The DOCX document XML is malformed.');
  const body = xml.getElementsByTagNameNS(W, 'body')[0] ?? xml.documentElement;
  const out: string[] = [];
  let list: 'ul' | 'ol' | null = null;
  const closeList = () => { if (list) { out.push(`</${list}>`); list = null; } };
  const paragraph = (p: Element): string => {
    const props = child(p, 'pPr');
    const style = (attr(child(props ?? p, 'pStyle'), 'val') ?? '').toLowerCase();
    const align = attr(child(props ?? p, 'jc'), 'val');
    const content = paragraphContent(p) || '<br>';
    const alignStyle = align && ['center', 'right', 'both'].includes(align) ? ` style="text-align: ${align === 'both' ? 'justify' : align}"` : '';
    const heading = style.match(/^heading(\d)$/) ?? (style === 'title' ? ['', '1'] : null);
    if (heading) return `<h${Math.min(6, Number(heading[1]))}${alignStyle}>${content}</h${Math.min(6, Number(heading[1]))}>`;
    if (style.includes('quote')) return `<blockquote>${content}</blockquote>`;
    return `<p${alignStyle}>${content}</p>`;
  };
  for (const node of Array.from(body.children)) {
    if (node.localName === 'p') {
      const props = child(node, 'pPr');
      const numbered = props && child(props, 'numPr');
      const style = (attr(child(props ?? node, 'pStyle'), 'val') ?? '').toLowerCase();
      if (numbered || style.includes('list')) {
        const kind = style.includes('number') ? 'ol' : 'ul';
        if (list !== kind) { closeList(); out.push(`<${kind}>`); list = kind; }
        out.push(`<li>${paragraphContent(node) || '<br>'}</li>`);
        continue;
      }
      closeList();
      out.push(paragraph(node));
    } else if (node.localName === 'tbl') {
      closeList();
      const rows = Array.from(node.children).filter(c => c.localName === 'tr').map(tr => `<tr>${Array.from(tr.children).filter(c => c.localName === 'tc').map(tc => `<td>${Array.from(tc.children).filter(c => c.localName === 'p').map(paragraphContent).join('<br>') || '<br>'}</td>`).join('')}</tr>`);
      out.push(`<table><tbody>${rows.join('')}</tbody></table>`);
    }
  }
  closeList();
  return sanitizeHTML(out.join('') || '<p><br></p>');
}

/* ----------------------------- DOCX export ----------------------------- */
const x = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!)).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
interface RunStyle { b?: boolean; i?: boolean; u?: boolean; s?: boolean; sup?: boolean; sub?: boolean; color?: string; size?: number; font?: string; }

function cssColorToHex(value: string): string | undefined {
  const hex = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) return hex[1].length === 3 ? hex[1].split('').map(c => c + c).join('') : hex[1];
  const rgb = value.match(/rgb\((\d+),\s*(\d+),\s*(\d+)/);
  return rgb ? rgb.slice(1, 4).map(n => Number(n).toString(16).padStart(2, '0')).join('') : undefined;
}

function runsFrom(node: Node, style: RunStyle = {}): string {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? '';
    if (!text) return '';
    const props = [style.font && `<w:rFonts w:ascii="${x(style.font)}" w:hAnsi="${x(style.font)}"/>`, style.b && '<w:b/>', style.i && '<w:i/>', style.u && '<w:u w:val="single"/>', style.s && '<w:strike/>', style.sup && '<w:vertAlign w:val="superscript"/>', style.sub && '<w:vertAlign w:val="subscript"/>', style.color && `<w:color w:val="${style.color}"/>`, style.size && `<w:sz w:val="${style.size}"/>`].filter(Boolean).join('');
    return `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}<w:t xml:space="preserve">${x(text)}</w:t></w:r>`;
  }
  if (!(node instanceof HTMLElement)) return '';
  const tag = node.tagName.toLowerCase();
  if (tag === 'br') return '<w:r><w:br/></w:r>';
  const next: RunStyle = { ...style };
  if (tag === 'b' || tag === 'strong' || Number(node.style.fontWeight) >= 600 || node.style.fontWeight === 'bold') next.b = true;
  if (tag === 'i' || tag === 'em' || node.style.fontStyle === 'italic') next.i = true;
  if (tag === 'u' || node.style.textDecoration.includes('underline')) next.u = true;
  if (tag === 's' || tag === 'strike' || tag === 'del' || node.style.textDecoration.includes('line-through')) next.s = true;
  if (tag === 'sup') next.sup = true;
  if (tag === 'sub') next.sub = true;
  const color = node.style.color || node.getAttribute('color') || '';
  if (color) next.color = cssColorToHex(color) ?? next.color;
  const size = node.style.fontSize.match(/^([\d.]+)(pt|px)$/);
  if (size) next.size = Math.round((size[2] === 'px' ? Number(size[1]) * 0.75 : Number(size[1])) * 2);
  const family = node.style.fontFamily || node.getAttribute('face') || '';
  const font = family.replace(/^['"]|['"]$/g, '').split(',')[0].trim();
  if (font) next.font = font;
  return Array.from(node.childNodes).map(c => runsFrom(c, next)).join('');
}

function paragraphXML(el: Element, opts: { style?: string; prefix?: string } = {}): string {
  const align = (el as HTMLElement).style?.textAlign;
  const jc = align === 'center' ? 'center' : align === 'right' ? 'right' : align === 'justify' ? 'both' : '';
  const ppr = [opts.style && `<w:pStyle w:val="${opts.style}"/>`, jc && `<w:jc w:val="${jc}"/>`].filter(Boolean).join('');
  const prefix = opts.prefix ? `<w:r><w:t xml:space="preserve">${x(opts.prefix)}</w:t></w:r>` : '';
  return `<w:p>${ppr ? `<w:pPr>${ppr}</w:pPr>` : ''}${prefix}${runsFrom(el)}</w:p>`;
}

function romanNumber(value: number): string {
  const parts: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let n = Math.max(1, Math.floor(value));
  let out = '';
  for (const [amount, symbol] of parts) while (n >= amount) { out += symbol; n -= amount; }
  return out;
}
function blocksXML(root: Element): string {
  const out: string[] = [];
  let inline: Node[] = [];
  const flushInline = () => {
    if (!inline.length) return;
    const wrapper = document.createElement('p');
    inline.forEach(n => wrapper.appendChild(n.cloneNode(true)));
    if ((wrapper.textContent ?? '').trim()) out.push(paragraphXML(wrapper));
    inline = [];
  };
  for (const node of Array.from(root.childNodes)) {
    if (!(node instanceof HTMLElement)) { inline.push(node); continue; }
    const tag = node.tagName.toLowerCase();
    if (['span', 'b', 'strong', 'i', 'em', 'u', 'a', 'font', 'sub', 'sup', 's', 'mark', 'code', 'br'].includes(tag)) { inline.push(node); continue; }
    flushInline();
    if (node.classList.contains('doc-shape')) {
      const glyph = node.classList.contains('circle') ? '○' : node.classList.contains('triangle') ? '△' : '□';
      out.push(`<w:p><w:r><w:rPr><w:color w:val="E8731A"/><w:sz w:val="64"/></w:rPr><w:t>${glyph}</w:t></w:r></w:p>`);
      continue;
    }
    const heading = tag.match(/^h([1-6])$/);
    if (heading) out.push(paragraphXML(node, { style: `Heading${Math.min(3, Number(heading[1]))}` }));
    else if (tag === 'ul' || tag === 'ol') Array.from(node.children).forEach((li, i) => { const kind = (node as HTMLOListElement).style.listStyleType; const marker = tag === 'ul' ? '• ' : kind === 'upper-roman' ? `${romanNumber(i + 1)}. ` : kind === 'lower-roman' ? `${romanNumber(i + 1).toLowerCase()}. ` : `${i + 1}. `; out.push(paragraphXML(li, { style: 'ListParagraph', prefix: marker })); });
    else if (tag === 'blockquote') out.push(paragraphXML(node, { style: 'Quote' }));
    else if (tag === 'hr') out.push(node.classList.contains('page-break') ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : '<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="auto"/></w:pBdr></w:pPr></w:p>');
    else if (tag === 'table') {
      const rows = Array.from(node.querySelectorAll('tr')).map(tr => `<w:tr>${Array.from(tr.children).map(td => `<w:tc><w:tcPr><w:tcW w:w="0" w:type="auto"/></w:tcPr>${paragraphXML(td)}</w:tc>`).join('')}</w:tr>`).join('');
      out.push(`<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="5000" w:type="pct"/><w:tblBorders><w:top w:val="single" w:sz="4"/><w:left w:val="single" w:sz="4"/><w:bottom w:val="single" w:sz="4"/><w:right w:val="single" w:sz="4"/><w:insideH w:val="single" w:sz="4"/><w:insideV w:val="single" w:sz="4"/></w:tblBorders></w:tblPr>${rows}</w:tbl><w:p/>`);
    } else if (tag === 'div' || tag === 'section' || tag === 'nav' || tag === 'figure') out.push(blocksXML(node));
    else out.push(paragraphXML(node));
  }
  flushInline();
  return out.join('');
}

export async function exportDocx(html: string, page: { landscape?: boolean; size?: 'a4' | 'letter' | 'legal' | 'custom'; widthMm?: number; heightMm?: number; border?: 'none' | 'single' | 'double'; fontFamily?: string; fontSize?: number; lineHeight?: number } = {}): Promise<Blob> {
  const container = document.createElement('div');
  const fontFamily = x(page.fontFamily || 'Georgia');
  const fontSizeHalfPoints = Math.max(2, Math.round((page.fontSize ?? 16) * 0.75 * 2));
  const lineSpacing = Math.max(240, Math.round(240 * (page.lineHeight ?? 1.6)));
  container.innerHTML = sanitizeHTML(html);
  const sizes = { a4: [11906, 16838], letter: [12240, 15840], legal: [12240, 20160] };
  const [w, h] = page.size === 'custom' ? [Math.round((page.widthMm ?? 210) * 1440 / 25.4), Math.round((page.heightMm ?? 297) * 1440 / 25.4)] : sizes[page.size ?? 'a4'];
  const pg = page.landscape ? `<w:pgSz w:w="${h}" w:h="${w}" w:orient="landscape"/>` : `<w:pgSz w:w="${w}" w:h="${h}"/>`;
  const pageBorders = page.border && page.border !== 'none'
    ? `<w:pgBorders w:offsetFrom="page"><w:top w:val="${page.border === 'double' ? 'double' : 'single'}" w:sz="8" w:space="24" w:color="685B4D"/><w:left w:val="${page.border === 'double' ? 'double' : 'single'}" w:sz="8" w:space="24" w:color="685B4D"/><w:bottom w:val="${page.border === 'double' ? 'double' : 'single'}" w:sz="8" w:space="24" w:color="685B4D"/><w:right w:val="${page.border === 'double' ? 'double' : 'single'}" w:sz="8" w:space="24" w:color="685B4D"/></w:pgBorders>`
    : '';
  const zip = new JSZip();
  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`);
  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  zip.file('word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  const heading = (n: number, size: number) => `<w:style w:type="paragraph" w:styleId="Heading${n}"><w:name w:val="heading ${n}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="${n - 1}"/></w:pPr><w:rPr><w:b/><w:sz w:val="${size}"/></w:rPr></w:style>`;
  zip.file('word/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="${W}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${fontFamily}" w:hAnsi="${fontFamily}"/><w:sz w:val="${fontSizeHalfPoints}"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="${lineSpacing}" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>${heading(1, 36)}${heading(2, 30)}${heading(3, 26)}<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="720"/></w:pPr><w:rPr><w:i/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="720"/></w:pPr></w:style><w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/></w:style></w:styles>`);
  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="${W}"><w:body>${blocksXML(container) || '<w:p/>'}<w:sectPr>${pg}<w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/>${pageBorders}</w:sectPr></w:body></w:document>`);
  return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', compression: 'DEFLATE' });
}

/* ------------------------------ PDF text ------------------------------ */
function decodePDFString(value: string): string {
  return value.replace(/\\([\\()])/g, '$1').replace(/\\n/g, '\n').replace(/\\r/g, '\r').replace(/\\t/g, '\t').replace(/\\([0-7]{1,3})/g, (_, o: string) => String.fromCharCode(parseInt(o, 8)));
}

/** Best-effort text extraction for simple, uncompressed PDFs. */
export async function readPDFAsHTML(file: Blob): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let source = '';
  for (let i = 0; i < bytes.length; i += 8192) source += String.fromCharCode(...bytes.subarray(i, i + 8192));
  const blocks = source.match(/BT[\s\S]*?ET/g) ?? [];
  const lines = blocks.flatMap(block => {
    const chunks: string[] = [];
    for (const m of block.matchAll(/\(((?:\\.|[^\\)])*)\)\s*Tj/g)) chunks.push(decodePDFString(m[1]));
    for (const arr of block.match(/\[(.*?)\]\s*TJ/gs) ?? []) {
      const values = Array.from(arr.matchAll(/\(((?:\\.|[^\\)])*)\)/g)).map(item => decodePDFString(item[1]));
      if (values.length) chunks.push(values.join(''));
    }
    return chunks;
  });
  const text = lines.join('\n').replace(/[^\S\r\n]+/g, ' ').trim();
  if (!text) return '<p><strong>Text could not be extracted from this PDF.</strong></p><p>It is probably scanned or compressed. Use the Document Viewer to read it, and type or paste replacement text here.</p>';
  return `<p>${escapeHTML(text).replace(/\n/g, '</p><p>')}</p>`;
}
