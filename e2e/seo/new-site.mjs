// What the new site answers for a live address (story 8.2): a 200, one permanent redirect to
// a 200, or neither.
//
//   staticAnswers()    worked out from next.config.mjs's redirects and the files in src/app, as
//                      the old-address guard's Jest half does (../old-addresses/resolve.mjs).
//                      Seconds, no build. A post, category, author, event, job or therapist
//                      also needs its record in the SEO check's content (fixtures/content.json).
//   runningAnswers()   asked of a server that is running: the final answer.
//
// Both give, for one address: { ok, expect, to, text }. `expect` and `to` are the old-address
// list's own words (200, or 308 and its target). A running server's answer also carries `page`,
// what the page there says to a search engine.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createResolver, loadRedirects } from '../old-addresses/resolve.mjs';
import { seoContent } from '../support/mock/fixtures/seoContent.mjs';
import { seoTherapistBySlug } from '../support/mock/fixtures/seoTherapists.mjs';
import { fetchLocal, startServers } from './check.mjs';
import { REDIRECT_ROUTES } from './compare.mjs';
import { addressKey, kindOf } from './live-site.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PERMANENT = [301, 308];

/** next.config.mjs's redirects and the files in src/app, read once. */
let resolver;
async function resolverOf(root = ROOT) {
  if (root === ROOT && resolver) return resolver;
  const { SERVICE_PAGE_SLUGS } = await import('../../src/data/servicePageSlugs.js');
  const made = createResolver({ root, redirects: loadRedirects(root), servedSlugs: SERVICE_PAGE_SLUGS });
  if (root === ROOT) resolver = made;
  return made;
}
/**
 * The redirect rule that catches an address, when it is one that sends everything under a path
 * to one page (/pricing-plans/:path* to the therapists) and so says nothing about this address.
 * A rule that keeps the variable part (/members-area/:id/events to that author's profile) means
 * the same thing there, and is none. Null when no such rule catches it.
 */
async function broadRule(address) {
  const { OWN, redirectOf } = await resolverOf();
  const rule = redirectOf(address)?.rule;
  const target = rule && OWN.find((r) => r.source === rule)?.destination;
  if (!target) return null;
  const variables = [...rule.matchAll(/:([a-z]+)/gi)].map((m) => m[1]);
  return variables.some((v) => !target.includes(`:${v}`)) ? rule : null;
}

/** One verdict from the hops an address takes and what stands at the end of them. */
function verdict(hops, end) {
  const said = [...hops.map((h) => `${h.status} to ${h.to}`), end.text].join(', then ');
  if (hops.length > 1) return { ok: false, text: `${hops.length} redirects: ${said}` };
  if (hops.length && !PERMANENT.includes(hops[0].status)) {
    return { ok: false, text: `not a permanent redirect: ${said}`, ...(hops[0].status === 307 && end.ok ? { temporary: hops[0].to } : {}) };
  }
  return {
    ok: end.ok,
    ...(hops.length ? { expect: hops[0].status, to: hops[0].to } : { expect: 200 }),
    text: said,
  };
}

/** Is the record a stored page shows in the SEO check's content? null: the page needs none we can name. */
function recorded(address) {
  const key = addressKey(address);
  const parts = key.split('/');
  const c = seoContent();
  switch (kindOf(key)) {
    case 'post': return c.postBySlug.has(parts[2]);
    case 'category': return c.categoryBySlug.has(parts[3]);
    case 'member': return c.authorBySlug.has(parts[2]);
    case 'event': return c.eventBySlug.has(parts[2]);
    case 'job': return c.jobBySlug.has(parts[2]);
    case 'therapist': return Boolean(seoTherapistBySlug(parts[2]));
    default: return null;
  }
}

export async function staticAnswers({ root = ROOT } = {}) {
  const { answerOf } = await resolverOf(root);
  return async (address) => {
    const { hops, lands, route } = answerOf(address);
    // An old name-slug link of a therapist: the page itself answers the 308 (the SEO check proves it).
    const moved = REDIRECT_ROUTES[addressKey(lands)];
    if (moved) return verdict([...hops.map((h) => ({ status: h.status, to: h.location })), { status: 308, to: moved }], { ok: true, text: '200' });
    // A therapist's booking page answers one 308 itself, to the profile (app/booking-calendar/[slug]).
    if (route.file === 'src/app/booking-calendar/[slug]/page.js') {
      const profile = `/service-page/${addressKey(lands).split('/')[2]}`;
      const to = seoTherapistBySlug(profile.split('/')[2]) ? profile : REDIRECT_ROUTES[profile];
      if (!to) return verdict([], { ok: false, text: '404, no such therapist' });
      return verdict([...hops.map((h) => ({ status: h.status, to: h.location })), { status: 308, to }], { ok: true, text: '200' });
    }
    let end = { ok: true, text: '200' };
    if (route.kind === 'missing') end = { ok: false, text: '404, no page there' };
    else if (route.kind === 'data' && recorded(lands) === false) end = { ok: false, text: `404 until its content is loaded (${route.file})` };
    return verdict(hops.map((h) => ({ status: h.status, to: h.location })), end);
  };
}

export function runningAnswers(base) {
  return async (address) => {
    const got = await fetchLocal(base, address);
    return { ...verdict(got.chain, { ok: got.status === 200, text: got.status ? String(got.status) : `no answer (${got.error})` }), page: got };
  };
}

/**
 * Runs `work(answer, name)` with the new site a command names: `code` (worked out), `build` (a
 * build made and served with the mock backend, as seo:check does, then stopped) or the address
 * of a server that is already running.
 */
export async function withNewSite(target, work) {
  const named = (answer) => async (address) => {
    const got = await answer(address);
    const rule = got.to ? await broadRule(address) : null;
    return rule ? { ...got, broad: rule } : got;
  };
  if (target === 'code') return work(named(await staticAnswers()), 'the new site’s code');
  if (target !== 'build') return work(named(runningAnswers(target)), target);
  const { base, stop } = await startServers({ reuse: false, backend: '0041' });
  try { return await work(named(runningAnswers(base)), 'a build of the new site'); } finally { await stop(); }
}
