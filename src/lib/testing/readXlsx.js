/**
 * Tests only (never imported by the app). readXlsx(bytes): what a person sees
 * in an .xlsx file. No library: a minimal zip reader (stored and deflate
 * entries) and the XML parts that matter: workbook (sheet names, order), its
 * rels, shared strings and each sheet's columns and cells. Styles are ignored.
 *
 *   { sheets: [{ name, widths: [number | null, …], rows: [[value, …], …] }] }
 *
 * A value is a number (numeric cell) or a string; an empty or missing cell is
 * ''. Trailing empty cells are dropped. Widths are the `<col width>` values as
 * written in the file (Excel's character units), by column.
 */
import { inflateRawSync } from 'zlib';

function unzip(input) {
  const buf = Buffer.from(input instanceof ArrayBuffer ? new Uint8Array(input) : input);
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('not a zip file');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const files = {};
  for (let n = 0; n < count; n += 1) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('bad central directory');
    const method = buf.readUInt16LE(p + 10);
    const compressed = buf.readUInt32LE(p + 20);
    const nameLength = buf.readUInt16LE(p + 28);
    const extraLength = buf.readUInt16LE(p + 30);
    const commentLength = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLength);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const data = buf.subarray(start, start + compressed);
    files[name] = (method === 0 ? data : inflateRawSync(data)).toString('utf8');
    p += 46 + nameLength + extraLength + commentLength;
  }
  return files;
}

const unescapeXml = (s) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');

const attrs = (tag) => {
  const out = {};
  for (const m of tag.matchAll(/([\w:]+)="([^"]*)"/g)) out[m[1]] = unescapeXml(m[2]);
  return out;
};

// All <t> text inside a fragment (plain or rich text runs), joined.
const textOf = (xml) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t(?:\s[^>]*)?\/>/g)].map((m) => unescapeXml(m[1] || '')).join('');

const columnIndex = (ref) => {
  const letters = ref.replace(/\d+$/, '');
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};

function readSheet(xml, shared) {
  const widths = [];
  for (const m of xml.matchAll(/<col\b[^>]*\/?>/g)) {
    const a = attrs(m[0]);
    for (let c = Number(a.min); c <= Number(a.max); c += 1) widths[c - 1] = a.width == null ? null : Number(a.width);
  }
  const rows = [];
  for (const rm of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const r = Number(attrs(rm[1]).r) - 1;
    const cells = [];
    for (const cm of (rm[2] || '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const a = attrs(cm[1]);
      const inner = cm[2] || '';
      const v = inner.match(/<v>([\s\S]*?)<\/v>/);
      let value = '';
      if (a.t === 's') value = shared[Number(v?.[1])] ?? '';
      else if (a.t === 'inlineStr') value = textOf(inner.match(/<is>([\s\S]*?)<\/is>/)?.[1] || '');
      else if (a.t === 'str' || a.t === 'e') value = v ? unescapeXml(v[1]) : '';
      else if (a.t === 'b') value = v ? v[1] === '1' : '';
      else value = v ? Number(v[1]) : '';
      cells[columnIndex(a.r)] = value;
    }
    const filled = Array.from(cells, (c) => (c === undefined ? '' : c));
    while (filled.length && filled[filled.length - 1] === '') filled.pop();
    rows[r] = filled;
  }
  return { widths, rows: Array.from(rows, (row) => row || []) };
}

export function readXlsx(bytes) {
  const files = unzip(bytes);
  const rels = {};
  for (const m of (files['xl/_rels/workbook.xml.rels'] || '').matchAll(/<Relationship\b[^>]*\/?>/g)) {
    const a = attrs(m[0]);
    rels[a.Id] = a.Target.replace(/^\/?(xl\/)?/, 'xl/');
  }
  const shared = [...(files['xl/sharedStrings.xml'] || '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1]));
  const sheets = [...files['xl/workbook.xml'].matchAll(/<sheet\b[^>]*\/?>/g)].map((m) => {
    const a = attrs(m[0]);
    const path = rels[a['r:id']];
    if (!files[path]) throw new Error(`sheet part ${path} missing`);
    return { name: a.name, ...readSheet(files[path], shared) };
  });
  return { sheets };
}

