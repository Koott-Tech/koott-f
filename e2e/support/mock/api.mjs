// The fixed-data koott-b: one route table, used two ways so the browser and the
// Next server always see the same answers:
//   - server.mjs serves it over HTTP on 127.0.0.1:5999 for the Next server's own
//     fetches (server components, ISR, `next build`), which page.route can't see;
//   - browser.mjs answers the browser's calls with it through page.route, where a
//     test can override single endpoints and read what was asked.
//
// Adding an endpoint: write its data as a function in fixtures/<noun>.mjs, then add
// one line to ROUTES below: [METHOD, '/path/with/:params', (ctx) => data]. The
// handler's return value is sent as { success: true, data }; return
// ctx.raw(status, body[, headers]) for anything else (e.g. a login's Set-Cookie; status 0 = the connection is lost). Paths are matched without the /api prefix.

import { blogList, siteConfig } from './fixtures/site.mjs';
import { curatedReviews } from './fixtures/reviews.mjs';
import { tagOptions } from './fixtures/tags.mjs';
import {
  psychologistBySlug, psychologistCacheVersion, psychologistDetails, psychologistList, psychologistOrder,
  psychologistPackages, psychologistRange, psychologistSlots, servicePrices,
} from './fixtures/therapists.mjs';
import { hiddenAsUnknown, ownTherapist } from './fixtures/ownTherapists.mjs';
import { assessmentList, betterParentingList, cmsPageBySlug, counsellingList } from './fixtures/pages.mjs';
import { JOBS, NO_TEAM_JOB, applyToJob, careerBySlug, careerList } from './fixtures/careers.mjs';
import {
  bookRemainingSession, cancelSession, clientPackages, clientPayments, clientProfile, clientReceipts, clientRefunds, clientSessions,
  downloadReceipt, followUp, requestChange, rescheduleSession, sessionById, submitFeedback, switchTherapist,
  updateClientProfile, sessionRefund,
} from './fixtures/client.mjs';
import {
  createAccount, emailLogin, forgotPassword, googleLogin, logout, profile, sendCode, verifyCode,
} from './fixtures/auth.mjs';
import { calendarAuthUrl, calendarConnect } from './fixtures/googleCalendar.mjs';
import {
  clientHistory, notesPasswordStatus, privateNotes, psychologistSessions, verifyNotesPassword,
} from './fixtures/psychologistSessions.mjs';
import { e2ePicture, openFile, proxyToFiles, voiceClip } from './fixtures/files.mjs';
import {
  adminCoupons, allSessions, leads, navCounts, openRefunds, savedViews, taskNotifications, tasks,
} from './fixtures/staff.mjs';
import {
  storedPsychologists, therapistGroups, therapistsSummary, updatePsychologist, uploadAudio,
} from './fixtures/staffTherapists.mjs';
import { decideSuggestion, priceSuggestions } from './fixtures/priceSuggestions.mjs';
import { bookingStatus, createOrder, holdSlot, paymentFailure, paymentSuccess, taxSetting } from './fixtures/payments.mjs';
import { clientCoupons, validateCoupon } from './fixtures/coupons.mjs';
import { adminPlans, adminTags, createPlan, publicPlans, retirePlan, updatePlan } from './fixtures/plans.mjs';
import { submitAssessment } from './fixtures/assessmentReports.mjs';
import { inboundLead, newsletterSubscribe, workshopRegister } from './fixtures/publicForms.mjs';
import { eventPageBySlug, eventPageList, eventRegistration } from './fixtures/events.mjs';
import { SEO_THERAPISTS, SEO_THERAPISTS_NO_0041, seoTherapistBySlug } from './fixtures/seoTherapists.mjs';
import {
  blogAuthor, blogCategories, blogCategory, blogPost, blogTopic, blogTopics, hubBlogList,
} from './fixtures/blog.mjs';
import {
  seoAuthor, seoAuthors, seoBlogList, seoCareer, seoCareers, seoCategories, seoCategory, seoEventPage, seoEventPages,
  seoPostBySlug,
} from './fixtures/seoContent.mjs';

export const MOCK_PORT = 5999;
export const MOCK_ORIGIN = `http://127.0.0.1:${MOCK_PORT}`;
export const MOCK_API = `${MOCK_ORIGIN}/api`;
/**
 * The same mock as the browser calls it (NEXT_PUBLIC_API_URL in env.mjs): on
 * `localhost`, as the app is, so the two are one site and the session cookie the
 * mock sets (SameSite=Lax, host-only) travels as it does on a laptop
 * (localhost:3000 → localhost:5001; cookies ignore ports). page.route answers it;
 * the Next server keeps calling 127.0.0.1 (API_INTERNAL_URL).
 */
export const MOCK_BROWSER_ORIGIN = `http://localhost:${MOCK_PORT}`;
export const MOCK_BROWSER_API = `${MOCK_BROWSER_ORIGIN}/api`;

const notFound = (ctx, what = 'Not found') => ctx.raw(404, { success: false, message: what });

/** A blog read: 'outage' → koott-b's 500, null → its 404, else its body (story 6.2). */
const blogAnswer = (ctx, data, message, what) => {
  if (data === 'outage') return ctx.raw(500, { success: false, message: 'Internal server error' });
  return data ? ctx.raw(200, { success: true, message, data }) : notFound(ctx, what);
};

/**
 * by-slug: the SEO mode's live therapists first (SEO mode only), then the six.
 * koott-b's 404 body. The no-0041 mode has no by-slug endpoint: always a 404.
 */
function therapistBySlug(ctx) {
  if (ctx.mode === 'seo-no-0041') return ctx.raw(404, { success: false, message: 'Not found' });
  const seo = ctx.mode === 'seo' ? seoTherapistBySlug(ctx.params.slug) : null;
  if (seo) return { psychologist: seo };
  return psychologistBySlug(ctx.params.slug) || ctx.raw(404, { success: false, error: 'Psychologist not found' });
}

/** [method, path pattern, handler(ctx)] — ctx: { method, path, params, query, body, headers, raw, state } */
export const ROUTES = [
  // Public therapist data (Home, profile, booking, ad landing; also the server's 404 check).
  ['GET', '/public/psychologists', (ctx) => psychologistList(ctx.state)],
  ['GET', '/public/psychologists/order', () => psychologistOrder()],
  ['GET', '/public/psychologists/by-slug/:slug', (ctx) => therapistBySlug(ctx)],
  ['GET', '/public/psychologists/:id/details', hiddenAsUnknown((ctx) => psychologistDetails(ctx.params.id) || notFound(ctx))],
  ['GET', '/public/psychologists/:id/packages', hiddenAsUnknown((ctx) => psychologistPackages(ctx.params.id, ctx.state))],
  ['GET', '/availability/public/psychologist/:id/slots', hiddenAsUnknown((ctx) => psychologistSlots(ctx.params.id, ctx.query))],
  ['GET', '/availability/psychologist/:id/range', () => psychologistRange()],
  ['GET', '/public/psychologists/cache-version', () => psychologistCacheVersion()],
  ['GET', '/public/reviews', () => curatedReviews()],
  // D0.2: Home's Our Services, /services and the expert pages read "From ₹" here.
  ['GET', '/public/services/prices', (ctx) => ctx.raw(200, servicePrices())],
  ['GET', '/tags', () => tagOptions()],
  // Story 8.1: the plans on sale (/plans-pricing reads them on the server), koott-b 8.1-B's shape.
  ['GET', '/plans', (ctx) => publicPlans(ctx.state)],

  // Content.
  // GET /blogs: the landing page's three (site.mjs BLOGS) unless a page or the
  // editor's pick is asked for (the Blog hub, story 6.2: fixtures/blog.mjs).
  ['GET', '/blogs', (ctx) => (ctx.query.page || ctx.query.editors_pick ? hubBlogList(ctx.query) : blogList({ limit: ctx.query.limit }))],
  // Story 6.2: the blog in koott-b 6.4's shapes (fixtures/blog.mjs); a post,
  // category or author it does not have is looked up in koott.in's recorded
  // ones (fixtures/seoContent.mjs), so the E6 parity journey reads every live
  // blog URL from the journeys' server; else koott-b's 404.
  ['GET', '/blogs/topics', () => blogTopics()],
  ['GET', '/blogs/topics/:slug', (ctx) => blogAnswer(ctx, blogTopic(ctx.params.slug), 'Topic retrieved successfully', 'Topic not found')],
  ['GET', '/blogs/categories', () => blogCategories()],
  ['GET', '/blogs/categories/:slug', (ctx) => blogAnswer(ctx, blogCategory(ctx.params.slug) || seoCategory(ctx.params.slug), 'Category retrieved successfully', 'Category not found')],
  ['GET', '/blogs/authors/:slug', (ctx) => blogAnswer(ctx, blogAuthor(ctx.params.slug) || seoAuthor(ctx.params.slug), 'Author retrieved successfully', 'Author not found')],
  ['GET', '/blogs/slug/:slug', (ctx) => blogAnswer(ctx, blogPost(ctx.params.slug) || seoPostBySlug(ctx.params.slug), 'Blog retrieved successfully', 'Blog not found')],
  ['GET', '/site-config/:key', (ctx) => siteConfig(ctx.params.key, ctx.state)],
  ['GET', '/counselling', () => counsellingList()],
  ['GET', '/assessments', () => assessmentList()],
  ['GET', '/better-parenting', () => betterParentingList()],
  // Story 7.2: the CMS pages, koott-b's bodies (assessmentsController / betterParentingController).
  ['GET', '/assessments/:slug', (ctx) => {
    const row = cmsPageBySlug('assessments', ctx.params.slug, { preview: ['1', 'true'].includes(ctx.query.preview) });
    return row ? ctx.raw(200, { success: true, message: 'Assessment retrieved', data: row }) : notFound(ctx, 'Assessment not found');
  }],
  ['GET', '/better-parenting/:slug', (ctx) => {
    const row = cmsPageBySlug('better-parenting', ctx.params.slug);
    return row ? ctx.raw(200, { success: true, message: 'Page retrieved', data: row }) : notFound(ctx, 'Page not found');
  }],
  // The three public assessments (story 5.1; health data, so made-up people only).
  ['POST', '/assessment-reports/:slug', submitAssessment],
  // Story 6.3: jobs with koott-b 6.4's team (fixtures/careers.mjs); a job it does not
  // have is looked up in koott.in's recorded ones, so the E6 parity journey reads every
  // live /jobs/<slug>. Both applications (the job's and 6.4's general one).
  // The `careersNoTeam` switch adds a role with no team (careers.journey: All only).
  ['GET', '/careers', (ctx) => careerList(ctx.state.switches.careersNoTeam ? [...JOBS, NO_TEAM_JOB] : JOBS)],
  ['GET', '/careers/slug/:slug', (ctx) => {
    const j = careerBySlug(ctx.params.slug);
    return j ? ctx.raw(200, { success: true, message: 'Career retrieved successfully', data: j }) : notFound(ctx, 'Career not found');
  }],
  ['POST', '/careers/apply', (ctx) => applyToJob(ctx)],
  ['POST', '/careers/slug/:slug/apply', (ctx) => applyToJob(ctx)],

  // The signed-in client's account.
  ['GET', '/clients/profile', (ctx) => clientProfile(ctx.state)],
  ['PUT', '/clients/profile', (ctx) => updateClientProfile(ctx)],
  ['GET', '/clients/sessions', (ctx) => clientSessions(ctx.state, ctx.query)],
  ['GET', '/clients/sessions/:id', (ctx) => {
    const s = sessionById(ctx.params.id, ctx.state);
    return s ? { session: s } : notFound(ctx, 'Session not found');
  }],
  ['GET', '/clients/sessions/:id/calendar', (ctx) => ({ google: `https://calendar.google.com/calendar/render?action=TEMPLATE&text=Koott+session+${ctx.params.id}`, ics: null })],
  ['GET', '/clients/sessions/:id/refund', (ctx) => sessionRefund(ctx)],
  ['PUT', '/clients/sessions/:id/cancel', (ctx) => cancelSession(ctx)],
  ['PUT', '/clients/sessions/:id/reschedule', (ctx) => rescheduleSession(ctx)],
  ['POST', '/clients/sessions/:id/change-request', (ctx) => requestChange(ctx)],
  ['POST', '/clients/sessions/:id/switch-therapist', (ctx) => switchTherapist(ctx)],
  ['POST', '/clients/sessions/:id/feedback', (ctx) => submitFeedback(ctx)],
  ['GET', '/clients/refunds', (ctx) => clientRefunds(ctx.state)],
  ['GET', '/clients/payments', () => clientPayments()],
  ['GET', '/clients/packages', (ctx) => clientPackages(ctx.state)],
  // Booking a session from a package or a plan already bought (stories 3.3 / 8.2).
  ['POST', '/clients/book-remaining-session', (ctx) => bookRemainingSession(ctx)],
  ['GET', '/clients/receipts', () => clientReceipts()],
  ['GET', '/clients/receipts/:id/download', (ctx) => downloadReceipt(ctx)],
  ['GET', '/clients/follow-up', () => followUp()],
  // One of the client's own therapists, shown on the site or not (story 2.4).
  ['GET', '/clients/therapists/:key', (ctx) => ownTherapist(ctx)],

  // Phone sign-in (the login sheet, the booking flow's number check).
  ['POST', '/phone-verification/send', (ctx) => sendCode(ctx)],
  ['POST', '/phone-verification/verify', (ctx) => verifyCode(ctx)],
  ['POST', '/phone-verification/create-account', (ctx) => createAccount(ctx)],
  // Google sign-in's exchange (the callback page, after Supabase's mocked OAuth step).
  ['POST', '/auth/google-login', (ctx) => googleLogin(ctx)],
  // The session cookie (story 10.2): email login, the on-load check, log out. The
  // Next server's staff page check reads /auth/profile too (story 10.3, src/proxy.js).
  ['POST', '/auth/login', (ctx) => emailLogin(ctx)],
  ['GET', '/auth/profile', (ctx) => profile(ctx)],
  ['POST', '/auth/logout', (ctx) => logout(ctx)],
  // Forgot password: one answer for every email (story 10.3).
  ['POST', '/auth/forgot-password', (ctx) => forgotPassword(ctx)],

  // Staff portals with nothing in them (the staff page journey, story 10.3).
  ['GET', '/coupons/admin', () => adminCoupons()],
  ['GET', '/refunds/count', () => openRefunds()],
  ['GET', '/admin/nav-counts', () => navCounts()],
  ['GET', '/admin/views', () => savedViews()],
  ['GET', '/admin/sessions/all', () => allSessions()],
  ['GET', '/leads', () => leads()],
  ['GET', '/tasks', () => tasks()],
  ['GET', '/tasks/notifications', () => taskNotifications()],

  // The staff Therapists page's Edit profile: voice intro, concern lines, package validity
  // (stories 3.13 / 3.14, requirement 7). A save is kept in state; the public reads answer from it.
  ['GET', '/admin/therapists/summary', () => therapistsSummary()],
  ['GET', '/admin/therapist-groups', () => therapistGroups()],
  ['GET', '/admin/psychologists', (ctx) => storedPsychologists(ctx.state)],
  ['POST', '/admin/upload/audio', (ctx) => uploadAudio(ctx)],
  ['PUT', '/admin/psychologists/:id', (ctx) => updatePsychologist(ctx)],
  // Prices HR suggests and Admin approves (story 5.3).
  ['GET', '/admin/price-suggestions', (ctx) => priceSuggestions(ctx)],
  ['POST', '/admin/price-suggestions/:id/approve', decideSuggestion('approve')],
  ['POST', '/admin/price-suggestions/:id/refuse', decideSuggestion('refuse')],

  // Story 8.1: /admin/plans (admins and superadmins). Writes are kept in state; GET /plans answers from it.
  ['GET', '/admin/plans', (ctx) => adminPlans(ctx.state)],
  ['POST', '/admin/plans', (ctx) => createPlan(ctx)],
  ['PUT', '/admin/plans/:id', (ctx) => updatePlan(ctx)],
  ['POST', '/admin/plans/:id/retire', (ctx) => retirePlan(ctx)],
  // The tag vocabulary staff read (every kind, inactive rows too): the plan form's therapist types.
  ['GET', '/admin/tags', () => adminTags()],

  // A therapist's Google Calendar link (the state koott-b signs, story 10.1).
  ['GET', '/psychologists/google-calendar/auth-url', (ctx) => calendarAuthUrl(ctx)],
  ['POST', '/psychologists/google-calendar/connect', (ctx) => calendarConnect(ctx)],

  // A therapist's sessions; private notes only after the server-side unlock (story 11.1).
  ['GET', '/psychologists/sessions', () => psychologistSessions()],
  ['GET', '/psychologists/private-notes/status', () => notesPasswordStatus()],
  ['POST', '/psychologists/private-notes/verify', (ctx) => verifyNotesPassword(ctx)],
  ['GET', '/psychologists/sessions/:id/private-notes', (ctx) => privateNotes(ctx)],
  ['GET', '/psychologists/clients/:clientId/session-history', (ctx) => clientHistory(ctx)],

  // Private files: login-checked 302 to a signed link; stored /images links 308 there (story 11.2).
  ['GET', '/files/:bucket/:key', (ctx) => openFile(ctx)],
  ['GET', '/images/session-attachments/:key', proxyToFiles('session-attachments')],
  ['GET', '/images/manual-bookings/:key', proxyToFiles('manual-bookings')],
  ['GET', '/images/static-files/e2e.png', (ctx) => e2ePicture(ctx)],
  ['GET', '/images/therapist-voice/:key', (ctx) => voiceClip(ctx)],

  // Paying for a booking (Razorpay checkout itself is stubbed in the browser).
  ['POST', '/payment/create-order', (ctx) => createOrder(ctx)],
  ['POST', '/payment/hold-slot', (ctx) => holdSlot(ctx)],
  ['POST', '/payment/success', (ctx) => paymentSuccess(ctx)],
  ['POST', '/payment/failure', (ctx) => paymentFailure(ctx)],
  ['GET', '/payment/booking-status/:orderId', (ctx) => bookingStatus(ctx)],
  ['GET', '/public/tax', (ctx) => taxSetting(ctx)],
  ['POST', '/coupons/validate', (ctx) => validateCoupon(ctx)],
  ['GET', '/clients/coupons', () => clientCoupons()],

  // The public forms koott-f's own routes relay (story 12.2): the Next server calls these.
  ['POST', '/leads/inbound', (ctx) => inboundLead(ctx)],
  ['POST', '/events/workshop-register', (ctx) => workshopRegister(ctx)],
  // Story U1: the old same-site newsletter address relays here (app/api/newsletter/subscribe).
  ['POST', '/newsletter/subscribe', (ctx) => newsletterSubscribe(ctx)],
  // Story 6.3: events in koott-b 6.4's shape, each state (fixtures/events.mjs; a slug it
  // does not have is looked up in koott.in's recorded events), and the signed-in
  // registration (GET / POST / DELETE, kept in state per mock instance).
  ['GET', '/event-pages/public', (ctx) => ctx.raw(200, { success: true, message: 'OK', data: eventPageList(ctx.query) })],
  ['GET', '/event-pages/public/:slug', (ctx) => {
    const row = eventPageBySlug(ctx.params.slug);
    return row ? ctx.raw(200, { success: true, message: 'OK', data: row }) : notFound(ctx, 'Event page not found');
  }],
  ['GET', '/events/:slug/registration', (ctx) => eventRegistration(ctx)],
  ['POST', '/events/:slug/registration', (ctx) => eventRegistration(ctx)],
  ['DELETE', '/events/:slug/registration', (ctx) => eventRegistration(ctx)],

  // Koott's own analytics (the browser batches events here): accepted and dropped.
  ['POST', '/analytics/events', () => ({})],
  ['POST', '/analytics/identify', () => ({})],
  ['POST', '/analytics/consent', () => ({})],
];

/** One "message" per answer, as koott-b's controllers word them. */
const found = (ctx, message, data) => ctx.raw(200, { success: true, message, data });
const or404 = (ctx, message, what) => (data) => (data ? found(ctx, message, data) : notFound(ctx, what));

/**
 * The content koott.in publishes (story 15.2), for the SEO check only: blog
 * posts, categories, authors (the /members-area pages), events and jobs as
 * koott-b answers them after migration 0042 and the Wix backup loader
 * (fixtures/seoContent.mjs). Both SEO modes serve them (with or without 0041).
 * Without a mode, the blog's paths answer story 6.2's fixture first
 * (fixtures/blog.mjs), and events and jobs story 6.3's (fixtures/events.mjs,
 * careers.mjs), then these records.
 */
export const SEO_CONTENT_ROUTES = [
  ['GET', '/blogs', (ctx) => found(ctx, 'Blogs retrieved successfully', seoBlogList(ctx.query))],
  ['GET', '/blogs/slug/:slug', (ctx) => or404(ctx, 'Blog retrieved successfully', 'Blog not found')(seoPostBySlug(ctx.params.slug))],
  ['GET', '/blogs/categories', (ctx) => found(ctx, 'Categories retrieved successfully', seoCategories())],
  ['GET', '/blogs/categories/:slug', (ctx) => or404(ctx, 'Category retrieved successfully', 'Category not found')(seoCategory(ctx.params.slug))],
  ['GET', '/blogs/authors', (ctx) => found(ctx, 'Authors retrieved successfully', seoAuthors())],
  ['GET', '/blogs/authors/:slug', (ctx) => or404(ctx, 'Author retrieved successfully', 'Author not found')(seoAuthor(ctx.params.slug))],
  // koott.in's recorded blog predates 0050: no topics (story 6.2's hub hides the section).
  ['GET', '/blogs/topics', (ctx) => found(ctx, 'Topics retrieved successfully', { topics: [] })],
  ['GET', '/blogs/topics/:slug', (ctx) => notFound(ctx, 'Topic not found')],
  ['GET', '/event-pages/public', (ctx) => found(ctx, 'OK', seoEventPages())],
  ['GET', '/event-pages/public/:slug', (ctx) => or404(ctx, 'OK', 'Event page not found')(seoEventPage(ctx.params.slug))],
  ['GET', '/careers', (ctx) => found(ctx, 'Careers retrieved successfully', seoCareers())],
  ['GET', '/careers/slug/:slug', (ctx) => or404(ctx, 'Career retrieved successfully', 'Career not found')(seoCareer(ctx.params.slug))],
];

const compile = (routes) => routes.map(([method, pattern, handler]) => {
  const keys = [];
  const re = new RegExp(`^${pattern.replace(/:([a-zA-Z_]+)/g, (_, k) => { keys.push(k); return '([^/]+)'; })}/?$`);
  return { method, pattern, re, keys, handler };
});
const compiled = compile(ROUTES);
const compiledSeoContent = compile(SEO_CONTENT_ROUTES);
const SEO_MODES = new Set(['seo', 'seo-no-0041']);

/**
 * Extra answers for the SEO check (e2e/seo/check.mjs), on top of ROUTES:
 * the therapist list also holds the local koott-b people with their live slug
 * and SEO copy, and by-slug answers every live /service-page/<slug> URL,
 * not-listed ones included (fixtures/seoTherapists.mjs; by-slug reads ctx.mode). Only `createMockApi({ mode: 'seo' })` uses them;
 * the gate and the journeys keep the six-person list, so no screenshot changes.
 * Posts, categories, authors, events and jobs come from SEO_CONTENT_ROUTES
 * (story 15.2), in both SEO modes.
 */
const SEO_OVERRIDES = {
  'GET /public/psychologists': () => {
    const base = psychologistList();
    return { ...base, psychologists: [...base.psychologists, ...SEO_THERAPISTS] };
  },
};

/**
 * The SEO check against a koott-b without migration 0041 (production on
 * 2026-12-09; `seo:check -- --backend no-0041`): the same people, but list
 * records carry no `slug` / `seo_*`, and by-slug answers 404 (therapistBySlug).
 */
const SEO_NO_0041_OVERRIDES = {
  'GET /public/psychologists': () => {
    const base = psychologistList();
    return { ...base, psychologists: [...base.psychologists, ...SEO_THERAPISTS_NO_0041] };
  },
};

/**
 * One mock backend instance. `overrides` is { 'GET /path': data | (ctx) => data },
 * matched on the exact path before the route table (same shape as routeApi in
 * mockBackend.mjs). `mode: 'seo'` adds SEO_OVERRIDES; `mode: 'seo-no-0041'` the
 * same people as a backend without 0041 would answer. `switches` turns fixture
 * variants on (state.switches; the HTTP mock's PUT /__switch changes them). Returns { handle(req) → { status, body, headers }, requests, unmatched, state };
 * each entry of `requests` is { method, path, query, body, headers }.
 * `state` is a per-instance object handlers keep things in: signing in, paying,
 * cancelling and rescheduling change it, and the client reads (sessions, refunds)
 * answer from it, so a journey sees its own changes. Nothing writes to it on the
 * pages the screenshot gate opens, so those answers stay the fixed data.
 */
export function createMockApi({ overrides = {}, mode, switches = {} } = {}) {
  if (mode === 'seo') overrides = { ...SEO_OVERRIDES, ...overrides };
  if (mode === 'seo-no-0041') overrides = { ...SEO_NO_0041_OVERRIDES, ...overrides };
  const requests = [];
  const unmatched = [];
  // `switches`: fixture variants a test turns on (all off by default), e.g. editedFooter (fixtures/site.mjs).
  const state = { switches: { ...switches } };

  function handle({ method = 'GET', url, body = null, headers = {} }) {
    const u = new URL(url, MOCK_ORIGIN);
    const path = u.pathname.replace(/^\/api(?=\/|$)/, '') || '/';
    const query = Object.fromEntries(u.searchParams);
    const raw = (status, b, h) => ({ __raw: true, status, body: b, headers: h });
    const ctx = { method, path, params: {}, query, body, headers, raw, state, mode };
    // headers too: the relays' x-koott-relay and X-Forwarded-For (story 12.2).
    requests.push({ method, path, query, body, headers });

    let handler = null;
    const o = overrides[`${method} ${path}`];
    if (o !== undefined) handler = typeof o === 'function' ? o : () => o;
    if (!handler) {
      // SEO modes: the content routes first (they are more specific than ROUTES' /blogs).
      for (const r of [...(SEO_MODES.has(mode) ? compiledSeoContent : []), ...compiled]) {
        if (r.method !== method) continue;
        const m = path.match(r.re);
        if (!m) continue;
        r.keys.forEach((k, i) => { ctx.params[k] = decodeURIComponent(m[i + 1]); });
        handler = r.handler;
        break;
      }
    }
    if (!handler) {
      unmatched.push(`${method} ${path}`);
      return { status: 404, body: { success: false, message: `Not mocked: ${method} ${path}` } };
    }
    const out = handler(ctx);
    if (out && out.__raw) return { status: out.status, body: out.body, headers: out.headers || {} };
    return { status: 200, body: { success: true, data: out ?? {} } };
  }

  return { handle, requests, unmatched, state };
}
