/**
 * Takes the visitor out of a page that Next is about to keep for everybody.
 *
 * Next draws a kept page anew with the address of whoever asked for it, query included, and writes
 * that address into the page. The page's data (React's "flight" rows, one per line or with a length
 * in front) says it in row 0: `c` is the address cut at every "/", `q` is the query. A text of 1,024
 * letters or more stands in a row of its own, and row 0 names that row. The HTML carries the same
 * rows, escaped, spread over `self.__next_f.push(...)` scripts at any point.
 *
 * So the rows are read here, not searched: a pattern would miss a query with a "/" in it or one cut
 * in two. What Next makes at build time is what is left: the path, and no query.
 */
const COLON = 58;
const NEWLINE = 10;
const COMMA = 44;
const QUOTE = 34;
const BACKSLASH = 92;
const TEXT_ROW = 84;
/** Rows with a length in front, as React's own reader tells them. */
const WITH_LENGTH = new Set(Buffer.from('TAOobUSsLlGgMmV'));
const PUSH = /(<script[^>]*>self\.__next_f\.push\()(\[[13],"[^<]*"\])(?=\)<\/script>)/g;
const ESCAPED = { '&': '\\u0026', '>': '\\u003e', '<': '\\u003c', '\u2028': '\\u2028', '\u2029': '\\u2029' };
/** Of a query's long values, how many are looked for in the cleaned page. */
const MOST_VALUES = 5;
const inScript = (value) => JSON.stringify(value).replace(/[&><\u2028\u2029]/g, (letter) => ESCAPED[letter]);

/** The reasons written here are safe to log (`known`); JSON.parse's own quote the text they stopped at. */
const fail = (why) => { throw Object.assign(new Error(why), { known: true }); };

/** Where each row's content starts and ends, by the row's id. */
function readRows(data) {
  const rows = new Map();
  let at = 0;
  while (at < data.length) {
    const colon = data.indexOf(COLON, at);
    const id = data.latin1Slice(at, colon < 0 ? at : colon);
    if (colon < 0 || !/^[0-9a-f]*$/.test(id)) fail('a row without a known id');
    if (WITH_LENGTH.has(data[colon + 1])) {
      const comma = data.indexOf(COMMA, colon);
      const size = data.latin1Slice(colon + 2, comma < 0 ? colon + 2 : comma);
      if (!/^[0-9a-f]+$/.test(size)) fail('a row without its length');
      const end = comma + 1 + parseInt(size, 16);
      if (end > data.length) fail('a row cut short');
      rows.set(id, { from: colon + 1, text: comma + 1, end });
      at = end;
    } else {
      const end = data.indexOf(NEWLINE, colon);
      if (end < 0) fail('a row without an end');
      rows.set(id, { from: colon + 1, end });
      at = end + 1;
    }
  }
  return rows;
}

/** The end of the JSON value that starts at `at`. */
function endOfValue(data, at) {
  let depth = 0;
  for (let i = at; i < data.length; i += 1) {
    const byte = data[i];
    if (byte === QUOTE) {
      for (i += 1; data[i] !== QUOTE; i += 1) {
        if (i >= data.length) fail('a text without an end');
        if (data[i] === BACKSLASH) i += 1;
      }
      if (depth === 0) return i + 1;
    } else if (byte === 91 || byte === 123) {
      depth += 1;
    } else if (byte === 93 || byte === 125) {
      if (depth === 0) return i;
      depth -= 1;
      if (depth === 0) return i + 1;
    } else if (byte === COMMA && depth === 0) {
      return i;
    }
  }
  return fail('a value without an end');
}

/** The top fields `c` and `q` of row 0: where they stand and what they say. */
function readAddress(data, row) {
  const found = {};
  if (data[row.from] !== 123) fail('row 0 is no object');
  let at = row.from + 1;
  while (at < row.end && !(found.c && found.q)) {
    const colon = endOfValue(data, at);
    const name = JSON.parse(data.utf8Slice(at, colon));
    const from = colon + 1;
    const end = endOfValue(data, from);
    if (name === 'c' || name === 'q') found[name] = { from, end, value: JSON.parse(data.utf8Slice(from, end)) };
    at = end + 1;
  }
  if (!Array.isArray(found.c?.value) || typeof found.q?.value !== 'string') fail('row 0 names no address');
  return found;
}

/**
 * What to put where in the rows of one page, and the query they gave away.
 * @param {Buffer} data the rows
 * @param {string} [path] the path to write instead of the visitor's (the 404 page all addresses share)
 */
function findAddress(data, path) {
  const rows = readRows(data);
  const { c, q } = readAddress(data, rows.get('0') || fail('no row 0'));
  const changes = [];
  const text = (value) => {
    if (typeof value !== 'string') fail('an address that is no text');
    if (value.startsWith('$$')) return value.slice(1);
    if (!value.startsWith('$')) return value;
    const row = rows.get(value.slice(1));
    if (row?.text === undefined || data[row.from] !== TEXT_ROW) fail('an address in an unknown place');
    changes.push({ from: row.from, end: row.end, put: 'T1,/' });
    return data.utf8Slice(row.text, row.end);
  };
  const address = c.value.map(text).join('/');
  const query = text(q.value);
  if (!address.startsWith('/')) fail('an address without a path');
  const cut = address.indexOf('?');
  const search = cut < 0 ? '' : address.slice(cut);
  const clean = path || (cut < 0 ? address : address.slice(0, cut));
  if (clean !== address || changes.length) {
    const parts = clean.split('/').map((part) => (part.startsWith('$') ? `$${part}` : part));
    changes.push({ from: c.from, end: c.end, put: JSON.stringify(parts) });
  }
  if (query) changes.push({ from: q.from, end: q.end, put: '""' });
  changes.sort((a, b) => a.from - b.from);
  return { changes, gaveAway: [search, query].filter((part) => part.length > 1) };
}

/** `data` from `start` to `end` with the changes made; a change that began earlier is only cut out. */
function changed(data, changes, start, end) {
  const parts = [];
  let at = start;
  for (const change of changes) {
    if (change.end <= start || change.from >= end) continue;
    if (change.from >= start) parts.push(data.subarray(at, change.from), Buffer.from(change.put));
    at = Math.min(change.end, end);
  }
  parts.push(data.subarray(at, end));
  return Buffer.concat(parts);
}

function cleanRows(data, path) {
  const { changes, gaveAway } = findAddress(data, path);
  return { gaveAway, result: changes.length ? changed(data, changes, 0, data.length) : data };
}

function cleanHtml(html, path) {
  const pieces = [...html.matchAll(PUSH)].map((match) => {
    const [kind, text] = JSON.parse(match[2]);
    return { kind, from: match.index + match[1].length, size: match[2].length, data: Buffer.from(text, kind === 3 ? 'base64' : 'utf8') };
  });
  const data = Buffer.concat(pieces.map((piece) => piece.data));
  const { changes, gaveAway } = findAddress(data, path);
  let result = '';
  let copied = 0;
  let start = 0;
  for (const { kind, from, size, data: piece } of pieces) {
    const first = start;
    const end = start + piece.length;
    start = end;
    if (changes.some((change) => change.from < end && change.end > first)) {
      const put = changed(data, changes, first, end).toString(kind === 3 ? 'base64' : 'utf8');
      result += html.slice(copied, from) + inScript([kind, put]);
      copied = from + size;
    }
  }
  return { gaveAway, result: result + html.slice(copied) };
}

/**
 * Cleans the page `value` (Next's own object) in place: everybody who waits for this drawing is
 * answered from the same object. Throws, with nothing changed, when the address is not where this
 * file knows it to be.
 * @returns {boolean} true when the visitor's query, or a long value of it, still stands in the page
 */
function withoutVisitor(value, path) {
  const rows = value.rscData && cleanRows(value.rscData, path);
  const html = value.html ? cleanHtml(value.html, path) : undefined;
  const gaveAway = new Set([...(rows?.gaveAway || []), ...(html?.gaveAway || [])]);
  // A short value ("anxiety") may well be a word of the page itself.
  // And only so many of them: each is looked for in the whole page while everybody else waits, and
  // an address can hold a thousand.
  const long = new Set();
  for (const query of gaveAway) for (const [, said] of new URLSearchParams(query)) if (said.length >= 12 && long.size < MOST_VALUES) long.add(said);
  long.forEach((said) => gaveAway.add(said));
  if (rows) value.rscData = rows.result;
  if (html) value.html = html.result;
  if (!gaveAway.size) return false;
  const others = [value.rscData, ...(value.segmentData?.values() || []), JSON.stringify(value.headers || {})];
  return [...gaveAway].some((text) => {
    const once = inScript(text).slice(1, -1);
    const forms = [text, once, inScript(once).slice(1, -1), text.replaceAll('&', '&amp;')];
    return forms.some((form) => value.html?.includes(form) || others.some((other) => other?.includes(form)));
  });
}

module.exports = { withoutVisitor };
