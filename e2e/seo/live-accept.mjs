// Accepts what `npm run live:check` found on the live koott.in (story 8.2). The only command
// that changes the saved lists (live-lists.mjs).
//
//   npm run live:accept                      accept test-results/live-site/capture.json
//   npm run live:accept -- --capture <file>  accept another capture
//   npm run live:accept -- --dry-run         show it, write nothing
//   npm run live:accept -- --new-site <url>  ask a server that is already running (one with the
//                                            content loaded); without it a build is made and
//                                            served with the mock backend, as seo:check does
//   npm run live:accept -- --also /a,/b      also accept these pages' changes, though their words
//                                            are written in the code: only once the user agreed,
//                                            and with the code changed to match. Also the yes for
//                                            the other three kinds held back below
//
// Run it after koott-b's backup refresh and e2e/seo/fixtures/build-content-fixtures.mjs, so new
// pages have their content. It adds new live addresses to both lists, and brings the expected
// details of stored content (a post, category, event, job or therapist) up to the live ones,
// showing each before and after. It leaves out, and names:
//   - a page whose words are written in the code and differ, unless --also names it (a new
//     address then goes to the old-address list alone: it must answer, but is not held to them);
//   - an address or file the new site has no answer for;
//   - a page that lost its own title, description, canonical, h1 or structured data;
//   - a new address that only a redirect for everything under a path catches;
//   - a part of the sitemap (/blog-posts-sitemap.xml) that is gone or much shorter: the count
//     the next check compares with stays;
//   - what the live site no longer serves or could not be read: an address never leaves a list,
//     and there is no option for it.
//
// Exit code: 0 done, nothing left out; 1 done, but something above was left out for a decision;
// 2 it refused or could not read a file: nothing was written.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { REPORT_DIR } from './live-check.mjs';
import { LIST_FILES, readLists, writeLists } from './live-lists.mjs';
import { changeLines, planAccept } from './live-report.mjs';
import { addressKey } from './live-site.mjs';
import { withNewSite } from './new-site.mjs';

export async function liveAccept(argv, { files = LIST_FILES, today = new Date().toLocaleDateString('en-CA'), log = console.log } = {}) {
  const { values: o } = parseArgs({
    args: argv,
    options: { capture: { type: 'string', default: path.join(REPORT_DIR, 'capture.json') }, also: { type: 'string', default: '' }, 'dry-run': { type: 'boolean', default: false }, 'new-site': { type: 'string', default: 'build' } },
  });
  const capture = JSON.parse(fs.readFileSync(o.capture, 'utf8'));
  log(`Capture of ${capture.source} made ${fs.statSync(o.capture).mtime.toLocaleString('en-CA')}, ${capture.pages.length} addresses\n`);
  const before = readLists(files);
  if (o['new-site'] === 'code') throw new Error('--new-site takes build or the address of a running server: what a page says cannot be worked out from the code');
  const also = o.also.split(',').map((s) => s.trim()).filter(Boolean);
  const plan = await withNewSite(o['new-site'], (answer) => planAccept({ capture, lists: before, answer, also }));

  const section = (heading, rows, line) => { if (rows.length) log([`${heading} (${rows.length})`, ...rows.flatMap(line), ''].join('\n')); };
  section('Added', plan.added, (r) => [`  ${r.url}  ${r.kind}, to the ${r.to.join(' and the ')}`]);
  section('Changed, as on the live site', plan.changed, (r) => [`  ${r.url}`, ...changeLines(r.changes)]);
  section('Left as they are: the words are written in the code, and need a decision', plan.waiting, (r) => [`  ${r.url}`, ...changeLines(r.changes)]);
  section('Held back: the live page lost words of its own; name it with --also if that is right', plan.lost, (r) => [`  ${r.url}  lost: ${r.lost.join(', ')}`, ...changeLines(r.changes)]);
  section('Kept as it was: a part of the live sitemap shrank', plan.dropped, (r) => [`  ${r.url}  ${r.says}`]);
  section('Not added: no answer of its own on the new site', plan.leftOut, (r) => [`  ${r.url}  ${r.why}`]);
  section('Kept, removal refused: an address never leaves the list', plan.kept, (r) => [`  ${r.url}  ${r.why}`]);

  const { urls, baseline, old } = plan.lists;
  const newParts = JSON.stringify(plan.sitemapParts) !== JSON.stringify(before.urlsMeta.sitemapParts || {});
  const touched = plan.added.length || plan.changed.length || newParts;
  const listed = new Set(urls.map((r) => addressKey(r.url)));
  const sitemap = capture.pages.filter((p) => p.inSitemap).map((p) => p.url);
  const inSitemap = new Set(sitemap.map((u) => addressKey(u)));
  const next = {
    urls, baseline, old,
    urlsMeta: { ...before.urlsMeta, ...(touched ? { accepted: today } : {}), count: urls.length, ...(newParts ? { sitemapParts: plan.sitemapParts } : {}) },
    baselineMeta: {
      ...before.baselineMeta, ...(touched ? { accepted: today } : {}), count: baseline.length,
      sitemapDiff: {
        added: sitemap.filter((u) => !listed.has(addressKey(u))),
        removed: urls.map((r) => r.url).filter((u) => !inSitemap.has(addressKey(u))),
      },
    },
  };
  if (o['dry-run']) log('Dry run: nothing was written.');
  else {
    const written = writeLists(next, files);
    log(written.length ? `Wrote ${written.map((f) => path.basename(f)).join(', ')}: ${before.urls.length} to ${urls.length} live addresses, ${before.old.length} to ${old.length} old addresses.` : 'Nothing to accept: no file changed.');
  }
  return plan.waiting.length || plan.lost.length || plan.dropped.length || plan.leftOut.length ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  liveAccept(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (err) => {
    process.stderr.write(`live:accept stopped, nothing was written: ${err.message}\n`);
    process.exitCode = 2;
  });
}
