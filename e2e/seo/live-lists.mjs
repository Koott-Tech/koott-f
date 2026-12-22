// The saved lists on disk (story 8.2), each written in the form it already has: one row a
// line, keys in a fixed order, so a change is a readable diff and no change is no diff.
//   live-urls.json   every live koott.in address, with its kind
//   baseline.json    what koott.in serves at each: the SEO check's expected details
//   ../old-addresses/addresses.json   every address that must keep answering, and how
// Only live-accept.mjs writes them.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const LIST_FILES = {
  urls: path.join(here, 'live-urls.json'),
  baseline: path.join(here, 'baseline.json'),
  old: path.join(here, '..', 'old-addresses', 'addresses.json'),
  hidden: path.join(here, 'hidden-pages.json'),
};

const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const lines = (rows, indent) => rows.map((r) => `${indent}${JSON.stringify(r)}`).join(',\n');

export function readLists(files = LIST_FILES) {
  const { urls, ...urlsMeta } = read(files.urls);
  const { urls: baseline, ...baselineMeta } = read(files.baseline);
  return { urls, urlsMeta, baseline, baselineMeta, old: read(files.old), hidden: read(files.hidden).pages };
}

/** The three files' text. */
export function listTexts({ urls, urlsMeta, baseline, baselineMeta, old }) {
  const withRows = (meta, rows) => `${JSON.stringify(meta, null, 2).replace(/\n}$/, ',')}\n  "urls": [\n${lines(rows, '    ')}\n  ]\n}\n`;
  return {
    urls: withRows(urlsMeta, urls),
    baseline: withRows(baselineMeta, baseline),
    old: `[\n${lines(old, '  ')}\n]\n`,
  };
}

/** Writes the files whose text changes, each in one step; returns their names. */
export function writeLists(lists, files = LIST_FILES) {
  const changed = Object.entries(listTexts(lists)).filter(([k, text]) => fs.readFileSync(files[k], 'utf8') !== text);
  for (const [k, text] of changed) {
    fs.writeFileSync(`${files[k]}.new`, text);
    fs.renameSync(`${files[k]}.new`, files[k]);
  }
  return changed.map(([k]) => files[k]);
}
