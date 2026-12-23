// The list of the site's own pictures, src/data/ownPictures.json (story 8.3): the pictures the
// code names with sitePicture('<file name in Wix>'), and where our copy of each is.
//
//   node scripts/own-pictures.mjs <koott-b's list.json>   the real list: keeps the entries the code
//                                                         needs; names each missing one, writes
//                                                         nothing and exits 1
//   node scripts/own-pictures.mjs --made-up               paths that no file answers yet, to build with
//
// koott-b's list: { "<file name in Wix, with ~>": { path, width, height, bytes, type, sha256 } }.
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = new URL('../', import.meta.url);
const LIST = new URL('src/data/ownPictures.json', ROOT);
/** Where the made-up paths point. Only this script makes a path from a name; the site takes it from the list. */
const BUCKET = 'static-files';

/** The pictures a source text names. */
export const namesIn = (text) => [...text.matchAll(/\bsitePicture\(\s*(["'`])([^"'`]+)\1\s*\)/g)].map((m) => m[2]);

/** Every picture the site's code names, sorted. */
export function namesInCode(dir = new URL('src/', ROOT)) {
  const files = fs.readdirSync(dir, { recursive: true }).filter((f) => /\.(js|jsx|ts|tsx)$/.test(f) && !/__(tests|fixtures)__/.test(f) && f !== 'lib/sitePictures.js');
  return [...new Set(files.flatMap((f) => namesIn(fs.readFileSync(new URL(f, dir), 'utf8'))))].sort();
}

/** The entries of `list` the code needs, and the names it lacks (or whose path is not on this site). */
export function pick(list, names) {
  const byName = new Map(Object.entries(list).map(([name, entry]) => [name.replace(/%7E/gi, '~'), entry]));
  const good = (name) => /^\/(?!\/)[^?#\s]+$/.test(byName.get(name)?.path ?? '');
  return { pictures: Object.fromEntries(names.filter(good).map((n) => [n, byName.get(n)])), missing: names.filter((n) => !good(n)) };
}

/** A list with a path for each name, by koott-b's own rule, and nothing else known. */
export const madeUp = (names) => Object.fromEntries(names.map((n) => [n, { path: `/api/images/${BUCKET}/site/${n.replace(/[^\w.-]/g, '-')}` }]));

function main([from]) {
  if (!from) throw new Error('Give koott-b\'s list, or --made-up');
  const names = namesInCode();
  const { pictures, missing } = pick(from === '--made-up' ? madeUp(names) : JSON.parse(fs.readFileSync(from, 'utf8')), names);
  if (missing.length) throw new Error(`${missing.length} of ${names.length} pictures have no own path in ${from}:\n  ${missing.join('\n  ')}\nNothing written.`);
  fs.writeFileSync(LIST, `${JSON.stringify(pictures, null, 2)}\n`);
  const unsized = Object.values(pictures).filter((p) => !p.width || !p.height).length;
  console.log(`${names.length} pictures written to ${fileURLToPath(LIST)}; ${unsized} without width and height`);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
