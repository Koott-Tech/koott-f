// Reads the SEO fields out of a page's server HTML: title, meta description,
// canonical, robots, the h1 count and texts, and the structured-data @types.
// Used by the reading of the live site (live-site.mjs) and the check
// (check.mjs), so both sides are read the same way.
//
// Plain string scanning, no HTML parser: the fields live in well-formed tags
// that both Wix and Next write the same simple way. Scripts, styles, templates
// and comments are removed before h1s are counted, so an "<h1" inside a JSON
// blob or a comment is not counted.

const NAMED = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’',
  ldquo: '“', rdquo: '”', hellip: '…', copy: '©', reg: '®',
};

/** Decodes HTML character references ("Plans &amp; Pricing" → "Plans & Pricing"). */
export function decodeEntities(s) {
  if (s == null) return s;
  return String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, ref) => {
    if (ref[0] === '#') {
      const code = ref[1] === 'x' || ref[1] === 'X' ? parseInt(ref.slice(2), 16) : parseInt(ref.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    const v = NAMED[ref.toLowerCase()];
    return v === undefined ? m : v;
  });
}

/** Collapses whitespace the way a browser shows a title. */
export const tidy = (s) => (s == null ? null : decodeEntities(String(s)).replace(/\s+/g, ' ').trim());

export const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return m ? (m[2] ?? m[3] ?? m[4] ?? '') : null;
};

function metaContent(head, key, value) {
  for (const m of head.matchAll(/<meta\b[^>]*>/gi)) {
    const v = attr(m[0], key);
    if (v && v.toLowerCase() === value) return tidy(attr(m[0], 'content') ?? '');
  }
  return null;
}

function allMetaContent(head, key, value) {
  const out = [];
  for (const m of head.matchAll(/<meta\b[^>]*>/gi)) {
    const v = attr(m[0], key);
    if (v && v.toLowerCase() === value) out.push(tidy(attr(m[0], 'content') ?? ''));
  }
  return out;
}

/** Every @type in a JSON-LD value: the top object, array items and @graph items. */
export function ldTypes(value) {
  const out = [];
  const visit = (v) => {
    if (Array.isArray(v)) { v.forEach(visit); return; }
    if (!v || typeof v !== 'object') return;
    const t = v['@type'];
    if (Array.isArray(t)) out.push(...t.map(String)); else if (t) out.push(String(t));
    if (Array.isArray(v['@graph'])) v['@graph'].forEach(visit);
  };
  visit(value);
  return out;
}

/** The text of an element's inner HTML: tags dropped, entities decoded, spaces collapsed. */
const textOf = (html) => tidy(html.replace(/<[^>]+>/g, ' ')) || '';

/**
 * @param {string} html  the page's server HTML
 * @returns {{ title: string|null, description: string|null, canonical: string|null,
 *   robots: string|null, h1Count: number, h1: string[], ldTypes: string[], ldErrors: number,
 *   ldScripts: number }}
 */
export function extractSeo(html) {
  const src = String(html || '');
  // Next streams some <title>/<meta> into the body; read the whole document.
  const titleMatch = src.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const canonicalTag = [...src.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0])
    .find((t) => (attr(t, 'rel') || '').toLowerCase().split(/\s+/).includes('canonical'));

  const ld = [];
  let ldErrors = 0;
  let ldScripts = 0;
  for (const m of src.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if ((attr(`<x ${m[1]}>`, 'type') || '').toLowerCase() !== 'application/ld+json') continue;
    ldScripts += 1;
    try { ld.push(...ldTypes(JSON.parse(m[2]))); } catch { ldErrors += 1; }
  }

  const body = src
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|template|noscript)\b[\s\S]*?<\/\1>/gi, '');
  const h1 = [...body.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => textOf(m[1]));
  const h1Count = (body.match(/<h1\b/gi) || []).length;

  const robots = [...allMetaContent(src, 'name', 'robots')].filter(Boolean).join(', ') || null;

  return {
    title: titleMatch ? tidy(titleMatch[1]) : null,
    description: metaContent(src, 'name', 'description'),
    canonical: canonicalTag ? (attr(canonicalTag, 'href') ?? null) : null,
    robots,
    h1Count,
    h1,
    ldTypes: [...new Set(ld)].sort(),
    ldErrors,
    ldScripts,
  };
}

/** "https://www.koott.in/a/b/?x" → "/a/b" (origin, query, hash and a trailing slash dropped). */
export function pathOf(url, base = 'https://www.koott.in') {
  if (url == null || url === '') return null;
  try {
    const u = new URL(url, base);
    const p = decodeURIComponent(u.pathname).replace(/\/+$/, '');
    return p || '/';
  } catch {
    return null;
  }
}
