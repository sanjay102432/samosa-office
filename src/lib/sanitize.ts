/**
 * Allowlist HTML sanitizer. Parsing happens in an inert document created by
 * DOMParser, so no scripts run and no resources load while cleaning.
 */
const ALLOWED_TAGS = new Set([
  'p', 'br', 'b', 'strong', 'i', 'em', 'u', 's', 'strike', 'del', 'ins', 'sub', 'sup', 'mark', 'small',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'a', 'img', 'hr',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption', 'colgroup', 'col', 'span', 'div', 'font',
  'figure', 'figcaption', 'section', 'article', 'header', 'footer', 'label', 'input', 'nav',
]);
const DROP_WITH_CONTENT = new Set(['script', 'style', 'iframe', 'object', 'embed', 'noscript', 'template', 'svg', 'math', 'link', 'meta', 'base', 'form', 'button', 'select', 'textarea', 'frame', 'frameset', 'title', 'head']);
const ALLOWED_ATTRS = new Set(['href', 'src', 'alt', 'title', 'colspan', 'rowspan', 'style', 'color', 'face', 'size', 'align', 'class', 'id', 'width', 'height', 'type', 'checked', 'data-sheet', 'start', 'contenteditable']);
const ALLOWED_STYLES = new Set([
  'color', 'background-color', 'font-size', 'font-family', 'font-weight', 'font-style', 'text-decoration', 'text-decoration-line',
  'text-align', 'margin-left', 'padding-left', 'width', 'max-width', 'height', 'vertical-align', 'line-height', 'border',
  'border-collapse', 'list-style-type', 'text-indent', 'break-before', 'page-break-before', 'float', 'margin', 'letter-spacing',
]);
const SAFE_IMAGE = /^data:image\/(png|jpe?g|gif|webp|bmp);base64,[a-z0-9+/=\s]+$/i;
const SAFE_LINK = /^(https?:|mailto:|tel:|#)/i;

function cleanStyle(value: string): string {
  return value.split(';').map(rule => rule.trim()).filter(Boolean).filter(rule => {
    const [prop, ...rest] = rule.split(':');
    const val = rest.join(':').toLowerCase();
    return ALLOWED_STYLES.has(prop.trim().toLowerCase()) && !/url\(|expression|javascript:|@import|behavior/.test(val);
  }).join('; ');
}

function cleanNode(node: Element, doc: Document) {
  for (const child of Array.from(node.children)) {
    const tag = child.tagName.toLowerCase();
    if (DROP_WITH_CONTENT.has(tag)) { child.remove(); continue; }
    if (!ALLOWED_TAGS.has(tag)) {
      cleanNode(child, doc);
      const fragment = doc.createDocumentFragment();
      while (child.firstChild) fragment.appendChild(child.firstChild);
      child.replaceWith(fragment);
      continue;
    }
    for (const attr of Array.from(child.attributes)) {
      const name = attr.name.toLowerCase();
      const value = attr.value.trim();
      if (!ALLOWED_ATTRS.has(name)) { child.removeAttribute(attr.name); continue; }
      if (name === 'contenteditable' && value !== 'false' && value !== 'true') { child.removeAttribute(attr.name); continue; }
      if (name === 'href' && !SAFE_LINK.test(value)) child.removeAttribute(attr.name);
      else if (name === 'src' && !SAFE_IMAGE.test(value)) child.removeAttribute(attr.name);
      else if (name === 'style') { const style = cleanStyle(value); if (style) child.setAttribute('style', style); else child.removeAttribute('style'); }
      else if (name === 'type' && tag === 'input' && value !== 'checkbox') child.remove();
    }
    if (tag === 'img' && !child.getAttribute('src')) { child.remove(); continue; }
    if (tag === 'a') { child.setAttribute('rel', 'noopener noreferrer'); child.setAttribute('target', '_blank'); }
    if (tag === 'input') child.setAttribute('type', 'checkbox');
    cleanNode(child, doc);
  }
}

export function sanitizeHTML(html: string): string {
  const doc = new DOMParser().parseFromString(`<!doctype html><body>${html}</body>`, 'text/html');
  cleanNode(doc.body, doc);
  // Remove comments, which can hide conditional markup.
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_COMMENT);
  const comments: Node[] = [];
  while (walker.nextNode()) comments.push(walker.currentNode);
  comments.forEach(comment => comment.parentNode?.removeChild(comment));
  return doc.body.innerHTML;
}

export function escapeHTML(value: string): string {
  return value.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] ?? ch));
}

export function htmlToText(html: string): string {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  doc.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
  doc.querySelectorAll('p,div,h1,h2,h3,h4,h5,h6,li,tr,blockquote,pre').forEach(el => el.append('\n'));
  doc.querySelectorAll('td,th').forEach(el => el.append('\t'));
  return (doc.body.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim();
}

export function textToHTML(text: string): string {
  return text.split(/\r?\n/).map(line => `<p>${escapeHTML(line) || '<br>'}</p>`).join('');
}

/** Tiny Markdown → HTML for viewing and import. Output is escaped then sanitized. */
export function markdownToHTML(md: string): string {
  const lines = md.replace(/\r/g, '').split('\n');
  const out: string[] = [];
  let list: 'ul' | 'ol' | null = null;
  let code = false;
  const inline = (s: string) => escapeHTML(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>');
  const closeList = () => { if (list) { out.push(`</${list}>`); list = null; } };
  for (const line of lines) {
    if (line.startsWith('```')) { closeList(); out.push(code ? '</code></pre>' : '<pre><code>'); code = !code; continue; }
    if (code) { out.push(escapeHTML(line) + '\n'); continue; }
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    const bullet = line.match(/^\s*[-*+]\s+(.*)$/);
    const ordered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (heading) { closeList(); out.push(`<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`); }
    else if (bullet || ordered) {
      const kind = bullet ? 'ul' : 'ol';
      if (list !== kind) { closeList(); out.push(`<${kind}>`); list = kind; }
      out.push(`<li>${inline((bullet ?? ordered)![1])}</li>`);
    } else if (/^>\s?/.test(line)) { closeList(); out.push(`<blockquote>${inline(line.replace(/^>\s?/, ''))}</blockquote>`); }
    else if (/^(-{3,}|\*{3,})$/.test(line.trim())) { closeList(); out.push('<hr>'); }
    else if (line.trim()) { closeList(); out.push(`<p>${inline(line)}</p>`); }
    else closeList();
  }
  closeList();
  if (code) out.push('</code></pre>');
  return sanitizeHTML(out.join(''));
}

export function htmlToMarkdown(html: string): string {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
    if (!(node instanceof Element)) return '';
    const inner = Array.from(node.childNodes).map(walk).join('');
    switch (node.tagName.toLowerCase()) {
      case 'h1': return `# ${inner}\n\n`;
      case 'h2': return `## ${inner}\n\n`;
      case 'h3': return `### ${inner}\n\n`;
      case 'h4': case 'h5': case 'h6': return `#### ${inner}\n\n`;
      case 'strong': case 'b': return `**${inner}**`;
      case 'em': case 'i': return `*${inner}*`;
      case 'code': return `\`${inner}\``;
      case 'a': return `[${inner}](${node.getAttribute('href') ?? ''})`;
      case 'li': return `${node.parentElement?.tagName === 'OL' ? `${Array.from(node.parentElement.children).indexOf(node) + 1}.` : '-'} ${inner}\n`;
      case 'ul': case 'ol': return `${inner}\n`;
      case 'blockquote': return `> ${inner}\n\n`;
      case 'br': return '\n';
      case 'hr': return '\n---\n\n';
      case 'tr': return `| ${Array.from(node.children).map(walk).join(' | ')} |\n`;
      case 'td': case 'th': return inner.trim();
      case 'table': return `${inner}\n`;
      case 'p': case 'div': return `${inner}\n\n`;
      default: return inner;
    }
  };
  return walk(doc.body).replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
