/**
 * Allow-list HTML sanitiser for CMS-authored rich text (blog bodies).
 *
 * The admin blog editor saves its document as HTML. Only admins write it, but
 * it is still rendered with dangerouslySetInnerHTML on public pages, so it is
 * cleaned first: known-safe tags survive, everything else is unwrapped (its
 * text kept) or dropped with its content (script, style, iframe, forms…);
 * attributes are reduced to a short per-tag list, inline styles and classes go
 * (the page's own typography applies), and link / image URLs must use a safe
 * scheme.
 *
 * In the browser it uses DOMParser. On the server (story 6.2: a post's text is
 * in the server HTML, AD-5) it uses sanitizeHtmlString below, which rebuilds the
 * markup from the same allow-lists without a DOM: nothing of the input is ever
 * passed through as it was written.
 */

const ALLOWED_TAGS = new Set([
  'p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li',
  'blockquote', 'pre', 'code', 'strong', 'b', 'em', 'i', 'u', 's', 'sub', 'sup',
  'a', 'img', 'figure', 'figcaption', 'span', 'div',
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
]);

// Removed together with everything inside them.
const DROP_TAGS = new Set([
  'script', 'style', 'iframe', 'object', 'embed', 'noscript', 'template', 'link', 'meta',
  'form', 'input', 'button', 'textarea', 'select', 'option', 'svg', 'math', 'video', 'audio', 'canvas',
]);

const ALLOWED_ATTRS = {
  a: ['href', 'title', 'target'],
  img: ['src', 'alt', 'title', 'width', 'height'],
  td: ['colspan', 'rowspan'],
  th: ['colspan', 'rowspan'],
};

const SAFE_HREF = /^(https?:|mailto:|tel:|\/|#)/i;
const SAFE_SRC = /^(https?:|\/|data:image\/(png|jpe?g|gif|webp);base64,)/i;

/** Does this string carry HTML block structure (vs plain / markdown-ish text)? */
export function looksLikeHtml(value) {
  return /<\/?(p|div|br|h[1-6]|ul|ol|li|blockquote|img|strong|em|a|span|table|figure)\b/i.test(String(value || ''));
}

function clean(node) {
  Array.from(node.childNodes).forEach((child) => {
    if (child.nodeType === 8) { child.remove(); return; }          // comment
    if (child.nodeType !== 1) return;                               // text stays

    const tag = child.tagName.toLowerCase();
    if (DROP_TAGS.has(tag)) { child.remove(); return; }
    if (!ALLOWED_TAGS.has(tag)) {
      clean(child);
      child.replaceWith(...Array.from(child.childNodes));           // unwrap, keep text
      return;
    }

    const keep = ALLOWED_ATTRS[tag] || [];
    Array.from(child.attributes).forEach((a) => {
      if (!keep.includes(a.name.toLowerCase())) child.removeAttribute(a.name);
    });

    if (tag === 'a') {
      const href = (child.getAttribute('href') || '').trim();
      if (!SAFE_HREF.test(href)) child.removeAttribute('href');
      if (child.getAttribute('target') === '_blank') child.setAttribute('rel', 'noopener noreferrer');
      else child.removeAttribute('target');
    }
    if (tag === 'img') {
      const src = (child.getAttribute('src') || '').trim();
      if (!SAFE_SRC.test(src)) { child.remove(); return; }
      child.setAttribute('loading', 'lazy');
    }

    clean(child);
  });
}

/** Clean HTML string -> safe HTML string. */
export function sanitizeHtml(html) {
  const raw = String(html || '');
  if (!raw.trim()) return '';
  if (typeof window === 'undefined' || typeof window.DOMParser === 'undefined') {
    return sanitizeHtmlString(raw);
  }
  const doc = new window.DOMParser().parseFromString(`<div>${raw}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return '';
  clean(root);
  return root.innerHTML;
}

// ---- without a DOM (story 6.2) -------------------------------------------------

/** Tags with no content and no closing tag. */
const VOID_TAGS = new Set(['br', 'hr', 'img', 'link', 'meta', 'input']);

/**
 * One token of HTML: a comment, a tag (name in 1, attributes in 2), a doctype or
 * processing instruction. Anything else, a stray `<` included, is text.
 */
const TOKEN = /<!--[\s\S]*?(?:-->|$)|<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*\/?>|<![^>]*>|<\?[^>]*>/g;
const ATTR = /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** An attribute value as the browser would read it (entities decoded). */
function decodeEntities(value) {
  return String(value).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);?/gi, (m, e) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    }
    const named = NAMED[e.toLowerCase()];
    return named === undefined ? m : named;
  });
}

const escapeAttr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Text between tags: entities as written stay, a bare `&`, `<` or `>` is escaped. */
const escapeTextKeepEntities = (s) => s
  .replace(/&(?!(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);)/gi, '&amp;')
  .replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The allowed attributes of one allowed tag, checked and re-escaped. Null: drop the tag (an image with no safe source). */
function cleanAttrs(tag, raw) {
  const keep = ALLOWED_ATTRS[tag] || [];
  const out = [];
  let src = null;
  let blank = false;
  for (const m of String(raw || '').matchAll(ATTR)) {
    const name = m[1].toLowerCase();
    if (!keep.includes(name) || out.some(([n]) => n === name)) continue;
    const value = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '').trim();
    if (tag === 'a' && name === 'href' && !SAFE_HREF.test(value)) continue;
    if (tag === 'a' && name === 'target') { if (value === '_blank') blank = true; continue; }
    if (tag === 'img' && name === 'src') { if (SAFE_SRC.test(value)) src = value; continue; }
    out.push([name, value]);
  }
  if (tag === 'img') {
    if (!src) return null;
    out.unshift(['src', src]);
    out.push(['loading', 'lazy']);
  }
  if (blank) out.push(['target', '_blank'], ['rel', 'noopener noreferrer']);
  return out.map(([n, v]) => ` ${n}="${escapeAttr(v)}"`).join('');
}

/**
 * The same allow-list as sanitizeHtml, without a DOM, for the server: the
 * markup is rebuilt token by token. Allowed tags keep only their allowed
 * attributes (re-quoted and escaped; link and image addresses checked after
 * their entities are decoded); other tags are unwrapped (their text kept);
 * DROP_TAGS go with everything inside them; comments go. Every element left
 * open is closed, and a closing tag with no opening one is dropped, so the
 * result nests properly.
 */
export function sanitizeHtmlString(html) {
  const raw = String(html || '');
  if (!raw.trim()) return '';
  let out = '';
  const open = []; // allowed elements still open
  let dropping = null; // { tag, depth } while inside a DROP_TAGS element
  let last = 0;
  const text = (s) => { if (!dropping && s) out += escapeTextKeepEntities(s); };

  for (const m of raw.matchAll(TOKEN)) {
    text(raw.slice(last, m.index));
    last = m.index + m[0].length;
    const tagName = m[2] ? m[2].toLowerCase() : null;
    if (!tagName) continue; // comment, doctype, processing instruction
    const closing = m[1] === '/';
    const selfClosing = /\/>$/.test(m[0]);

    if (dropping) {
      if (tagName === dropping.tag) {
        if (closing) dropping.depth -= 1;
        else if (!selfClosing) dropping.depth += 1;
        if (dropping.depth === 0) dropping = null;
      }
      continue;
    }
    if (DROP_TAGS.has(tagName)) {
      if (!closing && !selfClosing && !VOID_TAGS.has(tagName)) dropping = { tag: tagName, depth: 1 };
      continue;
    }
    if (!ALLOWED_TAGS.has(tagName)) continue; // unwrapped: its text stays

    if (closing) {
      if (VOID_TAGS.has(tagName)) continue;
      const at = open.lastIndexOf(tagName);
      if (at === -1) continue;
      while (open.length > at) out += `</${open.pop()}>`;
      continue;
    }
    const attrs = cleanAttrs(tagName, m[3]);
    if (attrs === null) continue;
    out += `<${tagName}${attrs}>`;
    if (!VOID_TAGS.has(tagName) && !selfClosing) open.push(tagName);
  }
  text(raw.slice(last));
  while (open.length) out += `</${open.pop()}>`;
  return out;
}

export default sanitizeHtml;
