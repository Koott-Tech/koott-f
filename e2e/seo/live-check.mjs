// What changed on the live koott.in, and does the new site answer all of it (story 8.2)?
//
//   npm run live:check                         read koott.in, compare, write the report
//   npm run live:check -- --capture <file>     compare a capture already made; reads nothing live
//   npm run live:check -- --new-site build     ask a real build (built and served with the mock
//                                              backend, as seo:check does): the final answer
//   npm run live:check -- --new-site <url>     ask a server that is already running
//   npm run live:check -- --out <folder>       where the report goes (default test-results/live-site)
//   npm run live:check -- --raw <folder>       keep every answer of koott.in there, and take the
//                                              ones already there instead of asking again
//
// Without --new-site the new site's answers are worked out from its code (new-site.mjs).
// Reading rules: live-site.mjs. About 15 minutes; koott.in is only read.
//
// Writes three files into the report folder and nothing else:
//   capture.json       every address with what it says; `npm run live:accept` reads this one
//   report.txt         what is printed
//   refresh-list.txt   new and changed content pages, for koott-b's scripts/wix-backup/refresh.js
//
// Exit code, the first that fits:
//   2  the run stopped (the sitemap or more than 1 in 100 addresses cannot be read, or a bad
//      option): no file was written
//   1  the new site has no answer for a live address or file; the report names them
//   3  not read whole: a page could not be read, or a part of the sitemap is gone, empty or lost
//      more than 1 in 10 of its addresses since the last accept
//   4  every address is answered, but koott.in changed: a new page, another title, description
//      or search detail, or a page only a broad redirect catches. The report says which; run
//      live:accept, or decide
//   0  nothing to do

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { LIST_FILES, readLists } from './live-lists.mjs';
import { compareWithLive, refreshList, reportText } from './live-report.mjs';
import { LIVE, createReader, readLiveSite } from './live-site.mjs';
import { withNewSite } from './new-site.mjs';

export const REPORT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../test-results/live-site');

/** `live` and `files` are for the tests, which read a stand-in site and their own lists. */
export async function liveCheck(argv, { live = {}, files = LIST_FILES, log = console.log } = {}) {
  const { values: o } = parseArgs({
    args: argv,
    options: {
      capture: { type: 'string' }, 'new-site': { type: 'string', default: 'code' }, out: { type: 'string', default: REPORT_DIR }, raw: { type: 'string' },
    },
  });
  const lists = readLists(files);
  let capture;
  if (o.capture) capture = JSON.parse(fs.readFileSync(o.capture, 'utf8'));
  else {
    const reader = createReader({ origin: LIVE, ...live, rawDir: o.raw || null });
    log(`Reading ${reader.origin}`);
    capture = await readLiveSite(reader, { saved: lists.urls.map((r) => r.url), old: lists.old.map((r) => r.path), hidden: lists.hidden }, { log });
    log(`  ${capture.pages.length} addresses: ${reader.count.asked} reads${reader.count.kept ? `, and ${reader.count.kept} answers kept from an earlier run in ${o.raw}` : ''}`);
  }

  const { report, text } = await withNewSite(o['new-site'], async (answer, name) => {
    const found = await compareWithLive({ capture, lists, answer });
    return { report: found, text: reportText(found, capture, name) };
  });
  fs.mkdirSync(o.out, { recursive: true });
  fs.writeFileSync(path.join(o.out, 'capture.json'), `${JSON.stringify({ ...capture, pages: undefined }).slice(0, -1)},"pages":[\n${capture.pages.map((p) => JSON.stringify(p)).join(',\n')}\n]}\n`);
  fs.writeFileSync(path.join(o.out, 'report.txt'), text);
  fs.writeFileSync(path.join(o.out, 'refresh-list.txt'), refreshList(report));
  log(`${text}\nWrote capture.json, report.txt and refresh-list.txt in ${o.out}`);
  return report.exitCode;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  liveCheck(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (err) => {
    process.stderr.write(`live:check stopped, no file was written: ${err.message}\n`);
    process.exitCode = 2;
  });
}
