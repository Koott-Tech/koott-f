/**
 * A post's body as ArticleBody draws it (story 6.2). Three shapes reach the page,
 * depending on which editor wrote the post (as BlogArticle read them before):
 *
 *   HTML in `content`            the admin editor (DocumentStyleEditor) and the
 *                                koott.in backup: sanitised, drawn as HTML
 *   `structured_content` blocks  the older block editor (heading, paragraph,
 *                                image, quote, spacer, link, list) and the 12 Dec
 *                                styled blocks (pull_quote, checklist, tips,
 *                                disclaimer: Figma 10312:11462), when a post holds them;
 *                                a `cta` block marks where the lime band goes
 *   markdown-ish `content`       imported posts: "## ", "### ", "> ", "- ", ![alt](src)
 *
 * bodyOf(post) → { kind: 'html', html } | { kind: 'blocks', blocks }. A block
 * the data leaves empty is dropped, never drawn empty. Links keep only safe
 * addresses (https:, http:, mailto:, tel:, a site path or #). Pure.
 */
import { looksLikeHtml, sanitizeHtmlString } from '@/lib/sanitizeHtml';

const SAFE_LINK = /^(https?:|mailto:|tel:|\/|#)/i;
const SAFE_IMG = /^(https?:|\/)/i;

const str = (v) => (v == null ? '' : String(v));
const blockText = (b) => str(b?.text ?? b?.content).trim();

/** "see [our guide](https://…) here" → ['see ', { text: 'our guide', href }, ' here'] (unsafe links stay text). */
export function inlineParts(value) {
  const textValue = str(value);
  const out = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m;
  while ((m = re.exec(textValue)) !== null) {
    if (m.index > last) out.push(textValue.slice(last, m.index));
    const href = /^www\./i.test(m[2]) ? `https://${m[2]}` : m[2];
    out.push(SAFE_LINK.test(href) ? { text: m[1], href } : m[1]);
    last = m.index + m[0].length;
  }
  if (last < textValue.length) out.push(textValue.slice(last));
  return out;
}

/** A pull quote's words: `segments` [{ text, accent }] as given, else the whole `text` plain. */
function quoteSegments(b) {
  if (Array.isArray(b.segments)) {
    return b.segments
      .map((s) => (typeof s === 'string' ? { text: s, accent: false } : { text: str(s?.text), accent: s?.accent === true }))
      .filter((s) => s.text.trim());
  }
  const t = blockText(b);
  return t ? [{ text: t, accent: false }] : [];
}

/** A titled item of a checklist or the tip cards: { title, text }, or a plain line as its title. */
function titledItems(items) {
  return (Array.isArray(items) ? items : [])
    .map((it) => (typeof it === 'string' ? { title: it.trim(), text: '' } : { title: str(it?.title).trim(), text: str(it?.text ?? it?.body).trim() }))
    .filter((it) => it.title || it.text);
}

const STYLED = {
  pull_quote: 'pull_quote', pullquote: 'pull_quote',
  checklist: 'checklist', numbered_checklist: 'checklist',
  tips: 'tips', tip_cards: 'tips',
  disclaimer: 'disclaimer',
};

/** Structured blocks → ArticleBody blocks. */
export function fromStructured(blocks) {
  const out = [];
  (Array.isArray(blocks) ? blocks : []).forEach((b) => {
    const type = str(b?.type).toLowerCase();
    const styled = STYLED[type];
    if (styled === 'pull_quote') {
      const segments = quoteSegments(b);
      if (!segments.length) return;
      // Pull quotes in a row share one card, a line each (Figma 10312:11462 draws two in one card).
      const prev = out[out.length - 1];
      if (prev?.type === 'pull_quote') prev.lines = [...(prev.lines || [prev.segments]), segments];
      else out.push({ type: 'pull_quote', segments });
      return;
    }
    if (styled === 'checklist' || styled === 'tips') { const items = titledItems(b.items); if (items.length) out.push({ type: styled, items }); return; }
    if (styled === 'disclaimer') { const t = blockText(b); if (t) out.push({ type: 'disclaimer', text: t }); return; }
    if (type === 'image') {
      const src = str(b.src || b.url).trim();
      if (SAFE_IMG.test(src)) out.push({ type: 'img', src, alt: str(b.alt), caption: str(b.caption).trim() || null });
      return;
    }
    if (type === 'spacer') return;
    if (type === 'cta') { out.push({ type: 'cta' }); return; } // where the page's "Talk to a psychologist" band goes
    if (type === 'link') {
      const href = str(b.href).trim();
      if (!href) return;
      out.push({ type: 'p', parts: [SAFE_LINK.test(href) ? { text: str(b.text) || href, href } : str(b.text) || href] });
      return;
    }
    if ((type === 'list' || type === 'ul' || type === 'ol') && Array.isArray(b.items)) {
      const items = b.items.map((it) => inlineParts(typeof it === 'string' ? it : blockText(it))).filter((p) => p.some((x) => (typeof x === 'string' ? x.trim() : x.text)));
      if (items.length) out.push({ type: type === 'ol' || b.ordered ? 'ol' : 'ul', items });
      return;
    }
    const t = blockText(b);
    if (!t) return;
    const level = type === 'heading' ? (Number(b.level) || 2) : (/^h[1-6]$/.test(type) ? Number(type[1]) : 0);
    if (level) { out.push({ type: level <= 2 ? 'h2' : 'h3', text: t }); return; }
    if (type === 'quote') { out.push({ type: 'quote', parts: inlineParts(t), cite: str(b.author).trim() || null }); return; }
    out.push({ type: 'p', parts: inlineParts(t) });
  });
  return out;
}

/** Markdown-ish text → ArticleBody blocks (a blank line between bullets keeps one list). */
export function fromMarkdownish(content) {
  const out = [];
  let list = null;
  const flush = () => { if (list?.length) out.push({ type: 'ul', items: list }); list = null; };
  str(content).split('\n').forEach((raw) => {
    const line = raw.trim();
    if (!line) return;
    if (line.startsWith('- ')) { (list ||= []).push(inlineParts(line.slice(2))); return; }
    flush();
    const img = line.match(/^!\[([^\]]*)\]\((https?:[^)\s]+)\)$/);
    if (img) { out.push({ type: 'img', src: img[2], alt: img[1], caption: null }); return; }
    if (line.startsWith('## ')) out.push({ type: 'h2', text: line.slice(3).trim() });
    else if (line.startsWith('### ')) out.push({ type: 'h3', text: line.slice(4).trim() });
    else if (line.startsWith('> ')) out.push({ type: 'p', parts: inlineParts(line.slice(2)) });
    else out.push({ type: 'p', parts: inlineParts(line) });
  });
  flush();
  return out;
}

/** HTML from the editor wins, then structured blocks, then plain text. */
export function bodyOf(post) {
  const content = str(post?.content);
  if (looksLikeHtml(content)) return { kind: 'html', html: sanitizeHtmlString(content) };
  if (Array.isArray(post?.structured_content) && post.structured_content.length) {
    return { kind: 'blocks', blocks: fromStructured(post.structured_content) };
  }
  return { kind: 'blocks', blocks: fromMarkdownish(content) };
}

/**
 * The body split after its opening paragraph, where Figma puts the Key points
 * callout (10312:11516): { lead, rest } of the same kind as the body. A body
 * that does not open with a paragraph has no lead (the callout goes first).
 */
export function splitLead(body) {
  if (body?.kind === 'html') {
    const m = body.html.match(/^\s*<p(?:\s[^>]*)?>[\s\S]*?<\/p>/i);
    return m ? { lead: { kind: 'html', html: m[0] }, rest: { kind: 'html', html: body.html.slice(m[0].length) } } : { lead: null, rest: body };
  }
  const blocks = body?.blocks || [];
  return blocks[0]?.type === 'p'
    ? { lead: { kind: 'blocks', blocks: [blocks[0]] }, rest: { kind: 'blocks', blocks: blocks.slice(1) } }
    : { lead: null, rest: { kind: 'blocks', blocks } };
}
