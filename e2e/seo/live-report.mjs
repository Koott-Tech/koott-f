// What changed on the live koott.in since the saved list, and what the new site answers
// (story 8.2, criterion 2); and what the accept step may write (criterion 3). Pure functions,
// no reading or writing (live-check.mjs and live-accept.mjs do that).

import { compareUrl } from './compare.mjs';
import { ALLOWED_TITLES, EXCEPTIONS, LANDING_ALIASES } from './expectations.mjs';
import { addressKey, isNotFoundPage, kindOf } from './live-site.mjs';

/** Kinds the content backup holds (koott-b scripts/wix-backup/refresh.js). */
const BACKED_UP = ['post', 'category', 'member', 'event', 'job', 'therapist'];
/** The peer-listener plans: under /service-page/, but not people. The refresh skips them. */
const PLANS = ['/service-page/koottukaari', '/service-page/koottukaari-1'];

export const isBackedUp = (url) => BACKED_UP.includes(kindOf(addressKey(url))) && !PLANS.includes(addressKey(url));
/**
 * Is the page's title and description stored content, which follows the live site? An author
 * page's are not: "Member Page | Koott" is written in src/app/members-area/[id]/profile/page.js.
 */
export const wordsAreStored = (url) => isBackedUp(url) && kindOf(addressKey(url)) !== 'member';
/** Not when the live address now moves on or shows another page: that needs a decision. */
const followsLive = (page) => page.kind !== 'page' && wordsAreStored(page.url);

/** A visitor gets a page there (or is sent to another site). */
const works = (page) => !page.error && !isNotFoundPage(page) && (page.status === 200 || Boolean(page.leaves));

const WORDS = ['title', 'description'];
const DETAILS = ['chain', 'canonical', 'robots', 'h1', 'ldTypes'];
const tidy = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : v ?? null);
const same = (a, b) => JSON.stringify(tidy(a)) === JSON.stringify(tidy(b));
const changesIn = (fields, before, after) => fields.filter((f) => !same(before[f], after[f])).map((field) => ({ field, before: before[field] ?? null, after: after[field] ?? null }));

/** Do these words say more than the site's own name? */
const ownWords = (title) => /[^\s|\-–—:™®]/.test(String(title ?? '').replace(/koott(\s+(care|wellness))?/gi, ''));
/**
 * What a live page has lost since it was saved. Wix now and then serves a page of ours without
 * its own words (title "Koott", no description), and a stored page's details follow the live
 * ones: so a loss is never followed until a person names the address.
 */
function losses(before, page) {
  const gone = [
    ['title', ownWords(before.title) && !ownWords(page.title)],
    ['description', tidy(before.description) && !tidy(page.description)],
    ['canonical', before.canonical && !page.canonical],
    ['h1', before.h1Count > 0 && !page.h1Count],
    ['structured data', (before.ldTypes || []).some((t) => !(page.ldTypes || []).includes(t))],
  ];
  return gone.filter(([, lost]) => lost).map(([what]) => what);
}

/** A part of the live sitemap that is gone, empty, or lost more than 1 in 10 of its addresses. */
const MAX_DROP = 0.1;
function sitemapDrops(before = {}, now = {}) {
  return Object.entries(before).sort(([a], [b]) => (a < b ? -1 : 1)).filter(([part, n]) => n > 0 && !(now[part] >= n * (1 - MAX_DROP)))
    .map(([part, n]) => ({ url: part, says: `${n} addresses last time, ${now[part] === undefined ? 'the part is gone' : now[part] || 'none'} now` }));
}

/**
 * Has a page of koott.in simply moved on the new site? One permanent redirect, either to
 * another live page (whose own title and description are held to the live ones already) or to
 * where the old-address list says it goes (/thank-you-page to My sessions: a decision, story
 * 6.1). The old-address list and its guard hold the redirect; there are no words to compare.
 * A row the accept step wrote is not a decision: it only says what the new site did. Nor is a
 * rule that sends every address under a path to one page (`broad`, new-site.mjs): it was not
 * written for this page.
 */
const FOUND = 'koott.in, found by the live-site check';
const isDecided = (row) => Boolean(row && !row.from.some((f) => f.startsWith(FOUND)));
/** A temporary redirect loses the address in Google, so it is an answer only where the list says it was decided. */
const decided = (got, row) => (got.temporary && row?.expect === 307 && isDecided(row) && row.to === got.temporary
  ? { ...got, ok: true, expect: 307, to: got.temporary, text: got.text.replace(/^not a permanent redirect: /, '') }
  : got);
const isCaughtOnly = (got, row) => Boolean(got.broad && !isDecided(row));
const hasMoved = (got, row, isLive) => Boolean(got.ok && got.to && !isCaughtOnly(got, row) && (isLive(addressKey(got.to))
  || ([307, 308].includes(row?.expect) && isDecided(row) && addressKey(row.to) === addressKey(got.to))));

const byKey = (rows) => new Map(rows.map((r) => [addressKey(r.url ?? r.path), r]));

/** The report's headings, in order. */
export const HEADINGS = [
  ['newPosts', 'New posts'],
  ['newTherapists', 'New therapists'],
  ['newHidden', 'New hidden pages (not in the live sitemap)'],
  ['newOther', 'Other new pages'],
  ['caught', 'New, and caught only by a rule for every address under a path: it needs a page or a redirect of its own, or a yes'],
  ['moved', 'Moved: one permanent redirect to the page that replaces it, held by the old-address guard'],
  ['notHeld', 'On one list only: answered, but not held to the live title and description'],
  ['storedWords', 'Changed title or description, stored content: the new site follows once accepted'],
  ['lost', 'Lost its own title, description, canonical, h1 or structured data: accept holds it back until a person names it'],
  ['codeWords', 'Changed title or description, WRITTEN IN THE CODE (or the address now shows another page): nothing changes until someone decides'],
  ['gone', 'Gone from the live site: they stay on the list and must keep working'],
  ['details', 'Other search details changed (redirect, canonical, robots, h1, structured data)'],
  ['notAPage', 'Not a page: koott.in answers 200 with its own "404 | Koott"'],
  ['sitemapDrop', 'Parts of the live sitemap that are gone, empty or much shorter than last time'],
  ['unreadable', 'Could not be read this time: the saved details stay'],
  ['unanswered', 'NO ANSWER on the new site: neither a 200 nor one permanent redirect'],
];
/** Something waits for the accept step or for a person. */
const TO_DO = ['newPosts', 'newTherapists', 'newHidden', 'newOther', 'caught', 'storedWords', 'lost', 'codeWords', 'details'];

/** What the command ends with: the worst thing found. live-check.mjs says what each means. */
function exitCodeOf(report) {
  if (report.unanswered.length) return 1;
  if (report.unreadable.length || report.sitemapDrop.length) return 3;
  return TO_DO.some((k) => report[k].length) ? 4 : 0;
}

/**
 * @param {object} o
 * @param {{ pages: object[] }} o.capture           live-site.mjs readLiveSite
 * @param {{ urls: object[], baseline: object[], old: object[] }} o.lists  the three saved lists' rows, and live-urls.json's own notes (urlsMeta)
 * @param {(url: string) => Promise<object>} o.answer  new-site.mjs
 */
export async function compareWithLive({ capture, lists, answer }) {
  const saved = byKey(lists.urls);
  const expected = byKey(lists.baseline);
  const old = byKey(lists.old);
  // An address known to have been live only from the old-address list's own words.
  const wasLive = (key) => expected.get(key)?.status === 200 || (old.get(key)?.from || []).some((f) => /koott\.in|live-urls/.test(f) && !/old \/career address/.test(f));
  const report = Object.fromEntries(HEADINGS.map(([k]) => [k, []]));
  const counts = { live: {}, notLive: 0 };
  const read = byKey(capture.pages);
  const isLive = (key) => read.has(key) && works(read.get(key));

  for (const page of capture.pages) {
    const key = addressKey(page.url);
    const live = works(page);
    if (live) counts.live[page.kind] = (counts.live[page.kind] || 0) + 1;
    else if (!wasLive(key) && isNotFoundPage(page)) { report.notAPage.push({ url: page.url }); continue; }
    else if (!page.error && !wasLive(key)) { counts.notLive += 1; continue; } // an address of the app's own, never on koott.in

    const got = decided(await answer(page.url), old.get(addressKey(page.url)));
    const row = { url: page.url, kind: page.kind, answer: got.text };
    if (!got.ok) report.unanswered.push(row);
    if (page.error) { report.unreadable.push({ ...row, reason: page.error }); continue; }
    if (!live) { report.gone.push({ ...row, status: page.status, ...(isNotFoundPage(page) ? { title: page.title } : {}) }); continue; }

    if (!saved.has(key) && isCaughtOnly(got, old.get(key))) {
      report.caught.push({ ...row, title: page.title ?? null, notIn: ['saved list'], linkedFrom: page.linkedFrom });
    } else if (!saved.has(key) && old.has(key) && hasMoved(got, old.get(key), isLive)) {
      report.moved.push({ ...row, title: page.title ?? null });
    } else if (saved.has(key) !== old.has(key)) {
      report.notHeld.push({ ...row, title: page.title ?? null, notIn: [saved.has(key) ? 'old-address list' : 'saved list'], linkedFrom: page.linkedFrom });
    } else if (!saved.has(key)) {
      const heading = { post: 'newPosts', therapist: 'newTherapists' }[page.kind]
        || (page.kind === 'page' && !page.inSitemap ? 'newHidden' : 'newOther');
      report[heading].push({ ...row, title: page.title ?? null, notIn: ['saved list', 'old-address list'], linkedFrom: page.linkedFrom });
    }
    const before = expected.get(key);
    if (!before) continue;
    const lost = losses(before, page);
    if (lost.length) { report.lost.push({ ...row, lost, changes: changesIn([...WORDS, ...DETAILS], before, page) }); continue; }
    const words = changesIn(WORDS, before, page);
    if (words.length) report[followsLive(page) ? 'storedWords' : 'codeWords'].push({ ...row, changes: words });
    const details = changesIn(DETAILS, before, page);
    if (details.length) report.details.push({ ...row, changes: details });
  }
  for (const url of capture.files || []) {
    const got = await answer(url);
    if (!got.ok) report.unanswered.push({ url, kind: 'file', answer: got.text });
  }
  report.sitemapDrop = sitemapDrops(lists.urlsMeta?.sitemapParts, capture.sitemapParts);
  return { ...report, counts, exitCode: exitCodeOf(report) };
}

const show = (v) => (v == null || v.length === 0 ? '(none)' : JSON.stringify(v));

/** One change as two lines, before and after. */
export const changeLines = (changes) => changes.flatMap((c) => (c.says ? [`      ${c.field}: new site ${c.says}`] : [`      ${c.field} before: ${show(c.before)}`, `      ${c.field} after:  ${show(c.after)}`]));

/** The report as text. Headings with nothing under them are left out; the counts name them all. */
export function reportText(report, capture, against) {
  const out = [`koott.in against the saved list and ${against}`, ''];
  const kinds = Object.entries(report.counts.live).sort(([a], [b]) => (a < b ? -1 : 1));
  out.push(`Live addresses: ${kinds.reduce((n, [, c]) => n + c, 0)} (${kinds.map(([k, c]) => `${c} ${k}`).join(', ')}); ${capture.sitemap} are in the live sitemap.`);
  out.push(`Asked and not on the live site: ${report.counts.notLive} (addresses of the new site or the old app in the old-address list).`);
  out.push(`Files on koott.in that must keep working: ${(capture.files || []).length} (linked from a page, or a part of the sitemap).`, '');
  for (const [k, heading] of HEADINGS) out.push(`${String(report[k].length).padStart(4)}  ${heading}`);
  const left = Object.entries(capture.leftOut).filter(([, list]) => list.length);
  if (left.length) out.push('', 'Left out by rule, not pages', ...left.map(([rule, list]) => `  ${rule}: ${list.join(', ')}`));
  for (const [k, heading] of HEADINGS) {
    if (!report[k].length) continue;
    out.push('', `${heading} (${report[k].length})`);
    for (const r of report[k]) {
      out.push(`  ${r.url}${r.status ? `  live answers ${r.status}${r.title ? `, ${show(r.title)}` : ''}` : ''}${r.says ? `  ${r.says}` : ''}${r.reason ? `  ${r.reason}` : ''}${r.answer ? `  new site: ${r.answer}` : ''}${r.lost ? `  lost: ${r.lost.join(', ')}` : ''}`);
      if (r.notIn) out.push(`      ${r.kind}, ${show(r.title)}; not in the ${r.notIn.join(' or the ')}${r.linkedFrom.length ? `; linked from ${r.linkedFrom.join(', ')}` : ''}`);
      if (r.changes) out.push(...changeLines(r.changes));
    }
  }
  return `${out.join('\n')}\n`;
}

/** The addresses the backup refresh should read, in its own list format: one path a line. */
export function refreshList(report) {
  const urls = [...report.newPosts, ...report.newTherapists, ...report.newOther, ...report.notHeld, ...report.storedWords, ...report.codeWords, ...report.details]
    .filter((r) => r.kind !== 'page' && isBackedUp(r.url)).map((r) => r.url);
  return `# New and changed content pages of koott.in, for koott-b: node scripts/wix-backup/refresh.js --list <this file>\n${[...new Set(urls)].sort().map((u) => `${u}\n`).join('')}`;
}

// ---- the accept step ----------------------------------------------------------------

const ENTRY = ['url', 'kind', 'status', 'chain', 'title', 'description', 'canonical', 'robots', 'h1Count', 'h1', 'ldTypes'];
const entryOf = (page, url, kind) => Object.fromEntries(ENTRY.map((k) => [k, { ...page, url, kind }[k]]));

/** Every address of `before` is still in `after`; otherwise an error that names it. */
export function refuseRemoval(what, before, after) {
  const now = new Set(after.map((r) => r.url ?? r.path));
  const lost = before.map((r) => r.url ?? r.path).filter((u) => !now.has(u));
  if (lost.length) throw new Error(`refused: ${what} would lose ${lost.join(', ')}. An address never leaves the list`);
}

/**
 * The three lists after accepting a capture, and what was done to them. Adds the live
 * addresses the new site answers; brings stored content's expected details up to the live
 * ones; leaves pages whose words are in the code alone unless `also` names them; never
 * removes or empties an entry. A new address whose page says something else on the new site
 * goes to the old-address list only: it must answer, and what it says needs a decision. So
 * does one that has moved (hasMoved), with nothing left to decide, and every file koott.in
 * links to. Held back until `also` names them: a page that lost its words (losses), a new
 * address only a broad redirect catches, and a sitemap part that shrank (by its own path).
 * @param {(url: string) => Promise<object>} answer  a running server's (new-site.mjs)
 * @param {string[]} also  addresses a person agreed to
 */
export async function planAccept({ capture, lists, answer, also = [] }) {
  const pages = byKey(capture.pages);
  const missing = lists.urls.filter((r) => !pages.has(addressKey(r.url)));
  if (missing.length) throw new Error(`refused: the capture does not cover ${missing.length} saved address(es), ${missing.slice(0, 3).map((r) => r.url).join(', ')}. An address never leaves the list; read the live site again`);

  const saved = byKey(lists.urls);
  const expected = byKey(lists.baseline);
  const old = byKey(lists.old);
  const newRows = []; // the old-address list holds one page twice, with and without a query: only ever added to
  const agreed = new Set(also.map((u) => addressKey(u)));
  // What the SEO check will hold a page to (check.mjs), the live site's new pages included.
  const rules = {
    baseline: new Map([...capture.pages.filter(works), ...lists.baseline].map((r) => [addressKey(r.url), r])),
    allowedTitles: ALLOWED_TITLES, exceptions: EXCEPTIONS, landingAliases: LANDING_ALIASES,
  };
  const isLive = (key) => pages.has(key) && works(pages.get(key));
  const done = { added: [], changed: [], waiting: [], lost: [], kept: [], leftOut: [], dropped: [] };

  for (const page of capture.pages) {
    const key = addressKey(page.url);
    if (!works(page)) {
      if (saved.has(key)) done.kept.push({ url: page.url, why: page.error || `the live site answers ${page.status}${isNotFoundPage(page) ? `, "${page.title}"` : ''}` });
      continue;
    }
    const agreedTo = agreed.delete(key);
    const got = await answer(page.url);
    if (!saved.has(key) || !old.has(key)) {
      if (!got.ok) { done.leftOut.push({ url: page.url, why: `the new site has no answer for it (${got.text})` }); continue; }
      if (!old.has(key) && got.broad && !agreedTo) { done.leftOut.push({ url: page.url, why: `caught only by the rule ${got.broad} (${got.text})` }); continue; }
      const to = [];
      if (!old.has(key)) {
        newRows.push({ path: page.url, from: [got.broad ? 'koott.in, a yes to where a broad redirect sends it (story 8.2)' : `${FOUND} (${page.kind})`], expect: got.expect, ...(got.to ? { to: got.to } : {}) });
        to.push('old-address list');
      }
      const settled = page.leaves || hasMoved(got, old.get(key), isLive);
      const differs = saved.has(key) || settled ? [] : compareUrl(page, got.page, rules).problems;
      if (differs.length && !agreedTo) {
        done.waiting.push({ url: page.url, changes: differs.map((d) => ({ field: d.field, says: d.message })) });
      } else if (!saved.has(key) && !settled) { // a page elsewhere has no details to hold ours to
        saved.set(key, { url: page.url, kind: page.kind });
        expected.set(key, entryOf(page, page.url, page.kind));
        to.push('saved list');
      }
      if (to.length) done.added.push({ url: page.url, kind: page.kind, to });
      continue;
    }
    const before = expected.get(key);
    const changes = changesIn([...WORDS, ...DETAILS], before, page);
    if (!changes.length) continue;
    const lost = agreedTo ? [] : losses(before, page);
    if (lost.length) { done.lost.push({ url: before.url, lost, changes }); continue; }
    if (followsLive(page) || agreedTo) {
      expected.set(key, entryOf(page, before.url, before.kind));
      done.changed.push({ url: before.url, changes });
    } else done.waiting.push({ url: before.url, changes });
  }
  for (const url of capture.files || []) {
    if (old.has(addressKey(url))) continue;
    const got = await answer(url);
    if (!got.ok) { done.leftOut.push({ url, why: `the new site has no answer for it (${got.text})` }); continue; }
    newRows.push({ path: url, from: [`${FOUND} (file)`], expect: got.expect, ...(got.to ? { to: got.to } : {}) });
    done.added.push({ url, kind: 'file', to: ['old-address list'] });
  }
  const partsWere = lists.urlsMeta?.sitemapParts || {};
  const sitemapParts = { ...partsWere, ...capture.sitemapParts };
  for (const drop of sitemapDrops(partsWere, capture.sitemapParts)) {
    if (agreed.delete(drop.url)) { if (capture.sitemapParts?.[drop.url] === undefined) delete sitemapParts[drop.url]; continue; }
    sitemapParts[drop.url] = partsWere[drop.url];
    done.dropped.push(drop);
  }
  if (agreed.size) throw new Error(`--also names ${[...agreed].join(', ')}, which is not a live address`);

  const order = (a, b) => (a.url < b.url ? -1 : 1);
  const next = { urls: [...saved.values()].sort(order), baseline: [...expected.values()].sort(order), old: [...lists.old, ...newRows] };
  refuseRemoval('the saved list', lists.urls, next.urls);
  refuseRemoval('the expected search details', lists.baseline, next.baseline);
  refuseRemoval('the old-address list', lists.old, next.old);
  return { ...done, sitemapParts, lists: next };
}
