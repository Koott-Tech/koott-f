/** @jest-environment node */
/**
 * Story U1, "Every old address still answers" (user rule, 18 Dec): every address
 * that worked before keeps working, either served or by ONE permanent (308)
 * redirect to the page with the same intent.
 *
 * This is the static half of the guard: e2e/old-addresses/resolve.mjs answers each
 * address as Next's own loader and router helpers would, from next.config.mjs and
 * the src/app files. The runtime half, on a production build, is
 * e2e/old-addresses/old-addresses.guard.mjs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { BLOG_TAGS } from '@/data/blogTags';
import { CONDITION_SLUGS } from '@/data/conditions';
import { STATIC_PAGE_SLUGS } from '@/data/koottStaticPages';
import { postsWithTag, resolveTag } from '@/lib/blog/tags';
import { createResolver, loadRedirects } from '../../e2e/old-addresses/resolve.mjs';

const ROOT = path.resolve(__dirname, '../..');
const SERVED_SLUGS = new Set([...CONDITION_SLUGS, ...STATIC_PAGE_SLUGS]);
const { OWN, redirectOf, answerOf } = createResolver({
  root: ROOT, redirects: loadRedirects(ROOT), servedSlugs: SERVED_SLUGS,
});

const CONTENT = JSON.parse(fs.readFileSync(path.join(ROOT, 'e2e/seo/fixtures/content.json'), 'utf8'));
/** The one post each koott.in hashtag page lists (read 23 Dec 2026). */
const HASHTAG_POST = {
  counselling: 'visiting-a-counselor-vs-psychotherapist',
  EmotionalEating: 'emotional-eating-understanding-your-cravings-and-developing-healthy-habits',
  feelingdepressed: 'celebritiesondepression',
  Fivelovelanguages: 'five-love-languages',
  KeralaMentalHealth: 'kerala-mental-health',
  KeralaPsychiatrist: 'emotional-eating-understanding-your-cravings-and-developing-healthy-habits',
  KeralaPsychologist: 'emotional-eating-understanding-your-cravings-and-developing-healthy-habits',
  knowledgeisourright: 'needofsexeducationandimpactofnosexeducation',
  LearnFromKoott: 'benefits-of-smiling',
  MalayaliCounsellor: 'grief-and-loss-a-small-guide',
  MalayaliPsychiatrist: 'five-love-languages',
  MalayaliPsychologist: 'five-love-languages',
  MalayaliTherapist: 'five-love-languages',
  Mentalhealthhelp: 'grief-and-loss-a-small-guide',
  psychology: 'visiting-a-counselor-vs-psychotherapist',
  psychotherapy: 'visiting-a-counselor-vs-psychotherapist',
  seekinghelpisbravery: 'visiting-a-counselor-vs-psychotherapist',
  sexualeducation: 'sexeducationinkerala',
  sexualhealthmatters: 'needofsexeducationandimpactofnosexeducation',
  therapist: 'grief-and-loss-a-small-guide',
  WakeUpKerala: 'kerala-mental-health',
};

// ---- the rules story U1 adds --------------------------------------------------

describe('next.config.mjs, as Next loads it', () => {
  test('every rule is a 308, but for the one page that comes back with new words (story 8.2)', () => {
    expect(OWN.filter((r) => !r.permanent || r.statusCode).map((r) => r.source)).toEqual(['/psychosis-treatment']);
  });
});

describe('each removed page answers one 308 to the page with the same intent (items 1, 3, 4, 5, 7, 10)', () => {
  test.each([
    // item 1: not /payment/success, so nobody sees a false success
    ['/payment/complete', '/profile/sessions'],
    ['/payment/complete?order_id=k1', '/profile/sessions?order_id=k1'],
    // item 3: the Event organizer dashboard is Marketing's
    ['/event-organizer', '/marketing'],
    ['/event-organizer/events', '/marketing/event-registrations'],
    ['/event-organizer/events-cms', '/marketing/events-cms'],
    ['/event-organizer/events-cms/create', '/marketing/events-cms/create'],
    ['/event-organizer/events-cms/ev-42/edit', '/marketing/events-cms/ev-42/edit'],
    // item 4
    ['/admin/wix-discover', '/admin/bookings'],
    ['/admin/wix-therapists', '/admin/therapists'],
    // item 5
    ['/dev/blog-editor-test', '/admin/blogs/new'],
    ['/dev/marketing-preview', '/marketing'],
    // item 7: the server answers it, no move in the browser
    ['/profile/contact', '/profile/profile'],
    // item 10 (user decision 18 Dec): the page builders' list, Assessment pages
    ['/admin/counselling', '/admin/assessments'],
    ['/admin/counselling/create', '/admin/assessments'],
    ['/admin/counselling/edit/cs-7', '/admin/assessments'],
    ['/superadmin/counselling', '/admin/assessments'],
  ])('%s → %s', (from, to) => {
    const { hops, route } = answerOf(from);
    expect(hops.map(({ status, location }) => ({ status, location }))).toEqual([{ status: 308, location: to }]);
    expect(route.kind).not.toBe('missing');
  });

  test('/event-list is the public events page, served at koott.in\'s own path (U1, D6.1)', () => {
    expect(answerOf('/event-list')).toMatchObject({ hops: [], route: { kind: 'page', file: 'src/app/event-list/page.js' } });
  });

  test('/profile/contact keeps its page file (the redirect answers first)', () => {
    expect(fs.existsSync(path.join(ROOT, 'src/app/profile/contact/page.js'))).toBe(true);
  });
});

// 23 Dec (story 8.2): the one file koott.in serves itself and links, from /depression-treatment.
describe('the Depression Thought Journal, a PDF at koott.in\'s own address', () => {
  const PDF = '/_files/ugd/624142_5f749d4f8b3c46f99c29c171abda6504.pdf';

  test('is served, with no redirect; an address with no file under public/ is not', () => {
    expect(answerOf(PDF)).toEqual({ hops: [], lands: PDF, route: { kind: 'page', file: `public${PDF}` } });
    expect(answerOf('/_files/ugd/other.pdf').route.kind).toBe('missing');
  });

  test('says nothing of who made it: koott.in\'s own copy does', () => {
    const pdf = fs.readFileSync(path.join(ROOT, 'public', PDF), 'latin1');
    expect(pdf.startsWith('%PDF-')).toBe(true);
    expect(pdf).toContain('/Title');
    expect(pdf).not.toMatch(/\/(Author|Keywords)\b|dc:creator/);
  });
});

// 22 Dec: koott.in's booking page for live Meta ads. It is noindex, so the sitemap
// list missed it; the ad's own query (fbclid, utm_*) must survive the hop.
describe('/booktherapist, the page live ads open', () => {
  test.each([
    ['/booktherapist', '/book-malayali-psychologists'],
    ['/booktherapist?utm_source=meta&fbclid=x1', '/book-malayali-psychologists?utm_source=meta&fbclid=x1'],
  ])('%s → %s', (from, to) => {
    const { hops, route } = answerOf(from);
    expect(hops.map(({ status, location }) => ({ status, location }))).toEqual([{ status: 308, location: to }]);
    expect(route.kind).not.toBe('missing');
  });
});

// Story 6.1: koott.in's Wix thank-you page, where a booking used to end and be counted.
describe('/thank-you-page, where a booking used to end', () => {
  test.each([
    ['/thank-you-page', '/profile/sessions'],
    ['/thank-you-page?orderId=o1&utm_source=google', '/profile/sessions?orderId=o1&utm_source=google'],
    ['/thank-you-page/booking-1?x=1', '/profile/sessions?x=1'],
  ])('%s → %s, one 308', (from, to) => {
    const { hops, route } = answerOf(from);
    expect(hops.map(({ status, location }) => ({ status, location }))).toEqual([{ status: 308, location: to }]);
    expect(route.kind).not.toBe('missing');
  });

  test('with a slash at the end: Next takes the slash off first, then the same 308 (two hops, accepted)', () => {
    expect(answerOf('/thank-you-page/?x=1').hops.map((h) => [h.status, h.location]))
      .toEqual([[308, '/thank-you-page?x=1'], [308, '/profile/sessions?x=1']]);
  });
});

// Story 8.2: pages of koott.in outside its sitemap, each to the page that is the same thing.
describe('the hidden koott.in pages (story 8.2)', () => {
  test.each([
    ['/bestmalayalipsychologists', '/book-malayali-psychologists'],
    ['/bookpsychologist-online?gclid=x1', '/book-malayali-psychologists?gclid=x1'],
    ['/couples-counselling', '/online-couples-therapy'],
    ['/eatingdisordertreatment', '/eating-disorder-treatment'],
    ['/online-counseling', '/online-counseling-in-kerala'],
    ['/personality-disorder-treatment', '/personality-disorder-management'],
    ['/s', '/'],
    // koott.in's own redirects out of Wix's page list, and its two other price-list addresses
    ['/copy-of-anxiety', '/psychology-internships'],
    ['/therapists', '/psychology-internships'],
    ['/therapists?utm_source=x', '/psychology-internships?utm_source=x'],
    ['/home', '/general-issues'],
    ['/book-online', '/book-malayali-psychologists'],
    ['/copy-of-depression', '/mood-disorder-treatment'],
    ['/malayali-psychologist-list?utm_source=x', '/book-malayali-psychologists?utm_source=x'],
    ['/pricing-plans', '/plans-pricing'],
    ['/pricing-plans/list', '/plans-pricing'],
    ['/event-details', '/event-details/positive-parenting-workshop-march'],
    // the sitemap's parts, the empty one too
    ['/blog-posts-sitemap.xml', '/sitemap.xml'],
    ['/member-profiles_p_first-chunk-sitemap.xml', '/sitemap.xml'],
    ['/dynamic-jobs_p_95db3e64_3fa4_4a71_9c25_f877bc63a43f_0_5000-sitemap.xml', '/sitemap.xml'],
    ['/submit-job-application', '/jobs'],
    // the peer-listener plans' booking pages, and the pages Wix made by itself
    ['/booking-calendar/koottukaari', '/plans-pricing'],
    ['/booking-calendar/koottukaari-1?utm_source=x', '/plans-pricing?utm_source=x'],
    ['/booking-calendar', '/book-malayali-psychologists'],
    ['/booking-form', '/book-malayali-psychologists'],
    ['/schedule', '/book-malayali-psychologists'],
    ['/service-page', '/book-malayali-psychologists'],
    ['/members', '/'],
    ['/fullscreen-page', '/'],
    ['/checkout', '/'],
    ['/cart-page', '/'],
    ['/paywall', '/'],
    ['/service-page/aswathy-raman', '/service-page/dr-aswathi-usha-raman'],
    ['/booking-calendar/aswathy-raman', '/service-page/dr-aswathi-usha-raman'],
    ['/members-area/78c4b254-3498-489b-b089-a1eca2e2f628/events', '/members-area/78c4b254-3498-489b-b089-a1eca2e2f628/profile'],
    ['/blog/hashtags/Fivelovelanguages', '/post/five-love-languages'],
    // Next matches in any letter case, so a link typed in lower case arrives too.
    ['/blog/hashtags/fivelovelanguages', '/post/five-love-languages'],
  ])('%s → %s, one 308', (from, to) => {
    const { hops, route } = answerOf(from);
    expect(hops.map((h) => [h.status, h.location])).toEqual([[308, to]]);
    expect(route.kind).not.toBe('missing');
  });

  test('/therapists moves alone: the pictures under it are still served, and nothing else is there', () => {
    const picture = fs.readdirSync(path.join(ROOT, 'public/therapists')).find((f) => f.endsWith('.webp'));
    for (const p of [`/therapists/${picture}`, '/therapists/made-up']) expect([p, redirectOf(p)]).toEqual([p, null]);
  });

  test('every hashtag goes to a post koott.in lists under it, or to a tag that holds that post', () => {
    const posts = new Map(CONTENT.posts.map((p) => [p.slug, p]));
    const rules = OWN.filter((r) => r.source.startsWith('/blog/hashtags/'));
    expect(rules).toHaveLength(21);
    expect(new Set(rules.map((r) => r.source.toLowerCase())).size).toBe(21);
    for (const { source, destination } of rules) {
      const post = HASHTAG_POST[source.split('/')[3]];
      expect([source, posts.has(post)]).toEqual([source, true]);
      if (destination.startsWith('/post/')) expect([source, destination]).toEqual([source, `/post/${post}`]);
      else expect([source, postsWithTag(CONTENT.posts, resolveTag(destination.split('/')[3], CONTENT.posts)).map((p) => p.slug)]).toEqual([source, expect.arrayContaining([post])]);
    }
  });

  test('a hashtag whose three posts no one tag holds keeps a page of its own, in both spellings', () => {
    for (const p of ['/blog/hashtags/MentalHealthMatters', '/blog/hashtags/mentalhealthmatters']) {
      expect(answerOf(p)).toMatchObject({ hops: [], route: { kind: 'data', file: 'src/app/blog/hashtags/[tag]/page.js' } });
    }
    const three = ['kerala-mental-health', 'needofsexeducationandimpactofnosexeducation', 'visiting-a-counselor-vs-psychotherapist'];
    const holds = BLOG_TAGS.filter((t) => { const s = postsWithTag(CONTENT.posts, t).map((p) => p.slug); return three.every((x) => s.includes(x)); });
    expect(holds).toEqual([]);
  });
});

describe('/counselling/<slug> (item 6)', () => {
  test.each([
    ['/counselling/anxiety-sadness', '/anxiety-treatment'],
    ['/counselling/depression', '/depression-treatment'],
  ])('%s goes straight to %s, a condition page, in one 308', (from, to) => {
    expect(SERVED_SLUGS.has(to.slice(1))).toBe(true);
    expect(CONDITION_SLUGS).toContain(to.slice(1));
    const { hops, route } = answerOf(from);
    expect(hops.map((h) => [h.status, h.location])).toEqual([[308, to]]);
    expect(route).toEqual({ kind: 'page', file: 'src/app/[conditionSlug]/page.js' });
  });

  test('a condition slug still goes to its top-level page in one 308', () => {
    const { hops, route } = answerOf('/counselling/ocd-treatment');
    expect(hops.map((h) => [h.status, h.location])).toEqual([[308, '/ocd-treatment']]);
    expect(route.kind).toBe('page');
  });
});

describe('the 307s that became 308s (item 8)', () => {
  test.each([
    ['/superadmin', '/admin'],
    ['/superadmin/admin', '/admin'],
    ['/superadmin/admin/doctors', '/admin/therapists'],
    ['/superadmin/admin/today', '/admin'],
    ['/superadmin/admin/timeline', '/admin/users'],
    ['/superadmin/admin/bookings', '/admin/bookings'],
    ['/superadmin/blogs', '/admin/blogs'],
    ['/superadmin/tasks', '/admin/tasks'],
    ['/superadmin/assessments?status=draft', '/admin/assessments?status=draft'],
    ['/superadmin/better-parenting', '/admin/better-parenting'],
    ['/superadmin/finance/payouts', '/finance/payouts'],
    ['/superadmin/psychologist/sessions?x=1', '/psychologist/sessions?x=1'],
    ['/admin/today', '/admin'],
    ['/admin/timeline?client=5', '/admin/users?client=5'],
    ['/admin/doctors', '/admin/therapists'],
    ['/marketing/sections', '/marketing/reports'],
    ['/marketing/sections?section=report:realtime', '/marketing/real-time?section=report%3Arealtime'],
    ['/marketing/sections?section=report:sources', '/marketing/reports/sources?section=report%3Asources'],
    ['/marketing/sections?section=ops', '/marketing/bookings?section=ops'],
    ['/marketing/reports/realtime', '/marketing/real-time'],
  ])('%s → %s, one 308', (from, to) => {
    const { hops, route } = answerOf(from);
    expect(hops.map((h) => [h.status, h.location])).toEqual([[308, to]]);
    expect(route.kind).not.toBe('missing');
  });
});

describe('/career/<slug> (item 9)', () => {
  test('a plain slug: one 308 to /jobs/<slug>, as story 6.3 left it', () => {
    expect(answerOf('/career/seo-executive-intern').hops.map((h) => [h.status, h.location]))
      .toEqual([[308, '/jobs/seo-executive-intern']]);
  });

  test.each([
    '/career/psychiatrist-%E2%80%94-part-time',
    '/career/child-behavioural-therapist-%E2%80%93-remote',
    '/career/clinical-psychologist-%e2%80%94--part-time',
  ])('%s: no config redirect; the redirect-only route answers it (one 308 to where the role is)', (p) => {
    expect(answerOf(p)).toEqual({ hops: [], lands: p, route: { kind: 'data', file: 'src/app/career/[slug]/route.js' } });
  });

  test('a slug with another encoded character still takes the config rule', () => {
    expect(answerOf('/career/a%20b').hops.map((h) => h.location)).toEqual(['/jobs/a%20b']);
  });
});

describe('the assessment questionnaires have pages of their own (story 5.1)', () => {
  test.each(['/assessments/big-five', '/assessments/dass-21', '/assessments/kalyana-raman'])('%s has no redirect', (p) => {
    expect(redirectOf(p)).toBeNull();
  });
});

// ---- story D6.1 (decision U1): koott.in's own paths serve; the old koott-f paths 308 there

describe('koott.in\'s own (Wix) paths are served, with no hop (D6.1)', () => {
  test.each([
    ['/post/abuse', 'src/app/post/[slug]/page.js'],
    ['/post/3-2-1-bhoom-what-is-countdown-mania', 'src/app/post/[slug]/page.js'],
    ['/event-details/pre-marital-workshop-march', 'src/app/event-details/[slug]/page.js'],
    ['/event-list', 'src/app/event-list/page.js'],
    ['/agreement', 'src/app/agreement/page.js'],
    ['/refundpolicy', 'src/app/refundpolicy/page.js'],
  ])('%s is served by %s', (address, file) => {
    const { hops, route } = answerOf(address);
    expect(hops).toEqual([]);
    expect(route.file).toBe(file);
  });

  test.each([
    ['/blog/abuse', '/post/abuse'],
    ['/blog/ocd-self-test?utm_source=x', '/post/ocd-self-test?utm_source=x'],
    ['/events', '/event-list'],
    ['/events?tab=past', '/event-list?tab=past'],
    ['/events/pre-marital-workshop-march', '/event-details/pre-marital-workshop-march'],
    ['/therapy-agreement', '/agreement'],
    ['/refund-policy', '/refundpolicy'],
    // koott.in's old monthless event slugs go straight to the event, not via /events
    ['/event-details/pre-marital-workshop', '/event-details/pre-marital-workshop-march'],
    ['/event-details/marital-conflict-workshop', '/event-details/marital-conflict-workshop-april'],
    ['/event-details/positive-parenting-workshop', '/event-details/positive-parenting-workshop-march'],
    // a Wix leftover whose target moved keeps one hop
    ['/workshops', '/event-list'],
  ])('%s → %s, one 308, and the target is served', (from, to) => {
    const { hops, route } = answerOf(from);
    expect(hops.map((h) => [h.status, h.location])).toEqual([[308, to]]);
    expect(route.kind).not.toBe('missing');
  });

  test('the hub\'s own /blog sections are not read as posts', () => {
    for (const p of ['/blog/categories', '/blog/page', '/blog/tags']) expect(redirectOf(p)).toBeNull();
    for (const p of ['/blog/categories/adhd', '/blog']) expect(answerOf(p).hops).toEqual([]);
  });

  test('files in public/events are not moved', () => {
    expect(redirectOf('/events/summer-workshop-hero.png')).toBeNull();
    expect(redirectOf('/events/summer-workshop-family-at-home.jpg')).toBeNull();
  });

  test('the old koott-f page files are gone; their addresses live on as the 308s above', () => {
    for (const f of ['src/app/blog/[slug]/page.js', 'src/app/events/page.js', 'src/app/events/[slug]/page.js',
      'src/app/therapy-agreement/page.js', 'src/app/refund-policy/page.js']) {
      expect([f, fs.existsSync(path.join(ROOT, f))]).toEqual([f, false]);
    }
  });
});

// ---- story D6.2 (decision U2): koott.in's blog pages answer at their own paths

describe('koott.in\'s blog pages and tags are served, with no hop (D6.2)', () => {
  test.each([
    ['/blog/page/2', 'src/app/blog/page/[n]/page.js'],
    ['/blog/page/9', 'src/app/blog/page/[n]/page.js'],
    ['/blog/categories/clinical-psychology-with-koott/page/6', 'src/app/blog/categories/[slug]/page/[n]/page.js'],
    ['/blog/tags/adhd', 'src/app/blog/tags/[slug]/page.js'],
    ['/blog/tags/adhd/page/2', 'src/app/blog/tags/[slug]/page/[n]/page.js'],
  ])('%s is served by %s', (address, file) => {
    const { hops, route } = answerOf(address);
    expect(hops).toEqual([]);
    expect(route).toEqual({ kind: 'data', file });
  });

  test('the list holds the audit\'s 186 live blog pages that had no route: 8 hub pages, 32 category pages, 146 tags', () => {
    const rows = JSON.parse(fs.readFileSync(path.join(ROOT, 'e2e/old-addresses/addresses.json'), 'utf8'));
    const u2 = rows.filter((r) => /^U2 \(D6\.2\)/.test(r.note || ''));
    expect(u2.filter((r) => /^\/blog\/page\/\d+$/.test(r.path)).map((r) => r.path))
      .toEqual(['/blog/page/2', '/blog/page/3', '/blog/page/4', '/blog/page/5', '/blog/page/6', '/blog/page/7', '/blog/page/8', '/blog/page/9']);
    expect(u2.filter((r) => r.path.startsWith('/blog/categories/'))).toHaveLength(32);
    expect(u2.filter((r) => r.path.startsWith('/blog/tags/'))).toHaveLength(146);
    for (const r of u2) expect(r.expect).toBe(200);
  });
});

// ---- every address of the audit (e2e/old-addresses/addresses.json) ------------------

const ROWS = JSON.parse(fs.readFileSync(path.join(ROOT, 'e2e/old-addresses/addresses.json'), 'utf8'));
const LIVE = JSON.parse(fs.readFileSync(path.join(ROOT, 'e2e/seo/live-urls.json'), 'utf8')).urls;
/** 308s a route handler or a page answers (not next.config): the row's own route file. */
const HANDLER_308 = {
  '/therapist-profile': 'src/app/therapist-profile/route.js',
  // A therapist's old name link, which posts on koott.in still use: the page sends it to the stored slug.
  '/service-page/shuhaima-hanna-katti': 'src/app/service-page/[slug]/page.js',
  '/service-page/dr-sangeetha-o-s': 'src/app/service-page/[slug]/page.js',
  // Decided by what koott-b has: therapists who have left, closed roles, a member who never wrote.
  ...Object.fromEntries(['ananya-p', 'anusmitha-praveen', 'aysha-muhammad', 'devika-kp', 'dr-albin-eldhose-1', 'dr-albin-eldhose-2', 'dr-muna', 'dr-pranav-manikandan', 'lakshmi-k-1', 'niya-joseph', 'rajina-rs', 'sinu-mehana']
    .map((slug) => [`/service-page/${slug}`, 'src/app/service-page/[slug]/page.js'])),
  ...Object.fromEntries(['client-wellness-coordinator', 'customer-success-manager', 'psychologist', 'seo-intern', 'social-mediaholic'].map((slug) => [`/jobs/${slug}`, 'src/app/jobs/[slug]/page.js'])),
  '/members-area/00000000-0000-4000-8000-000000000001/profile': 'src/app/members-area/[id]/profile/page.js',
};

/** The one booking page at an old name slug: straight to the profile's own slug. */
const HANDLER_BOOKING = { '/booking-calendar/shuhaima-hanna-katti': '/service-page/shuhaima-katti' };

describe('every old address answers, as the guard will check it on the build', () => {
  test('the list holds every koott.in live URL and the audit’s missing rows, once each', () => {
    const paths = new Set(ROWS.map((r) => r.path));
    expect(paths.size).toBe(ROWS.length);
    expect(LIVE.filter((u) => !paths.has(u.url)).map((u) => u.url)).toEqual([]);
    for (const p of [
      '/payment/complete', '/api/newsletter/subscribe', '/event-organizer', '/event-organizer/events',
      '/event-organizer/events-cms', '/event-organizer/events-cms/create', '/admin/wix-discover',
      '/admin/wix-therapists', '/admin/counselling', '/admin/counselling/create', '/superadmin/counselling',
      '/dev/blog-editor-test', '/dev/marketing-preview', '/counselling/anxiety-sadness', '/counselling/depression',
      '/profile/contact',
    ]) expect([p, paths.has(p)]).toEqual([p, true]);
  });

  test('every row says what it must answer; none is held back', () => {
    expect(ROWS.filter((r) => !r.expect).map((r) => r.path)).toEqual([]);
  });

  test('only a kept page of the past may lose the query', () => {
    expect(ROWS.filter((r) => r.dropsQuery).map((r) => HANDLER_308[r.path]).filter((f) => !/jobs|members-area/.test(f))).toEqual([]);
    expect(ROWS.filter((r) => r.dropsQuery)).toHaveLength(6);
  });

  test('a bracket in an address may come written as %28', () => {
    expect(answerOf('/jobs/psychology-internship-%28remote%29?x=1').hops.map((h) => h.location)).toEqual(['/psychology-internships?x=1']);
  });

  test('temporary: only the page whose words are being written anew', () => {
    expect(ROWS.filter((r) => r.expect === 307).map((r) => [r.path, r.to])).toEqual([['/psychosis-treatment', '/book-malayali-psychologists']]);
  });

  test.each(ROWS.map((r) => [r.path, r]))('%s', (address, row) => {
    const { hops, route } = answerOf(address);
    if (row.expect === 308 && HANDLER_308[address]) {
      expect(hops).toEqual([]);
      expect(route.file).toBe(HANDLER_308[address]);
    } else if (row.expect === 308 && hops.length === 0 && /^\/booking-calendar\//.test(address)) {
      // A therapist's booking page: its own route answers, to the same person's profile.
      expect(route.file).toBe('src/app/booking-calendar/[slug]/page.js');
      expect(row.to).toBe(HANDLER_BOOKING[address] || address.replace('/booking-calendar/', '/service-page/'));
    } else if (row.expect === 308 && /^\/career\/.*%E2%80%9[34]/i.test(address)) {
      // The dashed /career addresses: no config hop; the redirect-only route answers.
      expect(hops).toEqual([]);
      expect(route.file).toBe('src/app/career/[slug]/route.js');
      expect(row.to).toBe(address.replace('/career/', '/jobs/'));
    } else if ([307, 308].includes(row.expect)) {
      expect(hops.map((h) => [h.status, h.location])).toEqual([[row.expect, row.to]]);
      expect(route.kind).not.toBe('missing');
    } else {
      // 200, or /api/payment/result's own 302: no config redirect, a file serves it.
      expect(hops).toEqual([]);
      expect(route.kind).not.toBe('missing');
    }
  });
});
