/**
 * "This article includes" (story 6.2, requirement 8; Figma 10312:11507): the
 * table of contents is the post's h2s, each given an id for its anchor. Works
 * on the sanitised HTML of a post (koott.in's backed-up posts) and on
 * structured blocks. Pure, so Jest can test it.
 */

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };

/** The text of a bit of HTML: tags dropped, the common entities decoded, spaces collapsed. */
export function htmlText(html) {
  return String(html || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9#]+);/gi, (m, e) => {
      if (/^#x/i.test(e)) return String.fromCodePoint(parseInt(e.slice(2), 16) || 32);
      if (/^#\d+$/.test(e)) return String.fromCodePoint(parseInt(e.slice(1), 10) || 32);
      return ENTITIES[e.toLowerCase()] ?? m;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * An anchor id from a heading: lower case, letters and numbers of any script
 * (Malayalam headings keep their words), the rest as single hyphens. `used`
 * keeps ids unique on the page (`what-is-stress`, `what-is-stress-2`); an empty
 * result becomes `section-N`.
 */
export function headingId(text, used = new Set()) {
  let base = String(text || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  if (!base) base = `section-${used.size + 1}`;
  let id = base;
  for (let n = 2; used.has(id); n += 1) id = `${base}-${n}`;
  used.add(id);
  return id;
}

/** Sanitised HTML → the same HTML with an id on every h2, and the contents ({ id, text }). */
export function tocFromHtml(html) {
  const used = new Set();
  const items = [];
  const out = String(html || '').replace(/<h2(\s[^>]*)?>([\s\S]*?)<\/h2>/gi, (whole, _attrs, inner) => {
    const text = htmlText(inner);
    if (!text) return whole;
    const id = headingId(text, used);
    items.push({ id, text });
    return `<h2 id="${id}">${inner}</h2>`;
  });
  return { html: out, items };
}

/** Article blocks → the same blocks with an id on every h2, and the contents. */
export function tocFromBlocks(blocks) {
  const used = new Set();
  const items = [];
  const out = (Array.isArray(blocks) ? blocks : []).map((b) => {
    if (b?.type !== 'h2' || !String(b.text || '').trim()) return b;
    const id = headingId(b.text, used);
    items.push({ id, text: String(b.text).trim() });
    return { ...b, id };
  });
  return { blocks: out, items };
}
