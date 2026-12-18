// Events in koott-b 6.4's shape (story 6.3): GET /event-pages/public (the list),
// GET /event-pages/public/:slug, and the signed-in registration,
// GET / POST / DELETE /events/:slug/registration.
//
// Every date is a literal written against FIXED_NOW (Tue 8 Dec 2026, 10:00 IST,
// clock.mjs). The list's upcoming events are in 2031 and its past ones in 2026, so
// the Next server (which runs on the real clock) and the browser (on the fixed one)
// put each in the same tab. The Live event (09:30–10:30 IST on 8 Dec 2026) is only
// read by its slug: the server draws it as ended, the page's card turns it Live on
// the fixed clock after it hydrates (as an open page turns Live at the start).
//
// Like koott-b today (6.4 HELD, H44), each public row still carries the session
// link in `cms_data.sessionJoinUrl`: koott-f must never pass it on (the events
// journey looks for JOIN_LINK in the page's HTML). The registration answers carry
// it as `joinUrl`, to the signed-in, registered user only.
//
// One editor-built page from story 12.2 (WORKSHOP_EVENT_SLUG) stays: no times,
// only its date text (lib/events/state falls back to it).
// A slug not here is looked up in koott.in's recorded events (fixtures/seoContent.mjs),
// so the E6 parity journey reads the live /event-details/<slug> pages; else 404.

import { FIXED_NOW_MS } from '../clock.mjs';
import { sessionUserOf } from '../session.mjs';
import { seoEventPage } from './seoContent.mjs';

export const WORKSHOP_EVENT_SLUG = 'e2e-family-workshop';
/** The session link every fixture event uses (never in the page HTML). */
export const JOIN_LINK = 'https://meet.google.com/e2e-join-link';

const WORKSHOP_EVENT = {
  id: 'e2e-event-1',
  slug: WORKSHOP_EVENT_SLUG,
  status: 'published',
  seo_title: 'Family workshop | Koott',
  seo_description: 'An interactive online workshop for parents and children.',
  canonical_url: null,
  title: null,
  starts_at: null,
  ends_at: null,
  cancelled: false,
  cancelled_at: null,
  event: null,
  cms_data: {
    registerEventSlug: WORKSHOP_EVENT_SLUG,
    sessionJoinUrl: JOIN_LINK,
    topic: 'Family workshop',
    date: 'Sat, 6 March 2032',
    time: '11:00 AM IST',
    eventListCard: { scheduleText: 'Sat, 6 March 2032 at 11:00 AM IST' },
    ticketCard: { datetimeLine: 'Sat, 6 March 2032 · 11:00 AM IST · Online' },
  },
};

const HOST = {
  name: 'Aswathy Usha Raman',
  designation: 'Chief Consultant Psychologist',
  experience: 'M. Phil. - PhD Scholar',
  image: '/design/service/aswathy.webp',
};

const LEARN = [
  { text: 'Understanding Conflict Patterns: Discover why certain issues keep coming up and how to address them constructively.' },
  { text: 'Healthy Communication Skills: Learn how to express yourself clearly and listen with empathy, even during disagreements.' },
  { text: 'Rebuilding Trust and Emotional Safety: Gain tools to rebuild trust and create a safe space for open, honest conversations.' },
];

/** One event row as koott-b answers it (eventPagesController + 6.4's eventTimingFrom). */
function event({ n, slug, title, startsAt, endsAt, cancelled = false, host = null, poster, summary, body }) {
  return {
    id: `e2e-event-${n}`,
    slug,
    status: 'published',
    seo_title: `${title} | Koott`,
    seo_description: summary,
    canonical_url: null,
    created_at: '2026-11-01T09:00:00.000Z',
    updated_at: '2026-11-01T09:00:00.000Z',
    title,
    starts_at: startsAt,
    ends_at: endsAt,
    event: null,
    cancelled,
    cancelled_at: cancelled ? '2026-12-01T09:00:00.000Z' : null,
    cms_data: {
      registerEventSlug: slug,
      sessionJoinUrl: JOIN_LINK,
      topic: title,
      method: 'Online',
      posterUrl: poster,
      hero: { body: summary },
      speakers: { items: host ? [host] : [] },
      whatIsThis: { body },
      takeBack: { title: 'What You’ll Learn:', items: LEARN },
    },
  };
}

const MARITAL = event({
  n: 2,
  slug: 'e2e-marital-conflict-workshop',
  title: 'Marital Conflict Workshop - April',
  startsAt: '2031-04-12T13:30:00.000Z',
  endsAt: '2031-04-12T14:30:00.000Z',
  host: HOST,
  poster: '/design/events/poster-marital-conflict.webp',
  summary: 'Learn how to handle conflicts with care using skills like assertive communication and anger management, helping you communicate better and strengthen your relationship.',
  body: 'Every relationship faces challenges, but with the right tools, conflicts can strengthen your bond instead of breaking it. This workshop helps couples understand their conflicts, communicate effectively, and build a stronger, more connected relationship.',
});

const PRE_MARITAL = event({
  n: 3,
  slug: 'e2e-pre-marital-workshop',
  title: 'Pre-Marital Workshop - April',
  startsAt: '2031-04-26T13:30:00.000Z',
  endsAt: '2031-04-26T14:30:00.000Z',
  poster: '/design/events/arch-love.webp',
  summary: 'Prepare for a happy marriage by exploring communication and expectations together.',
  body: 'Getting married is a huge step, and being prepared is essential for a happy, lasting relationship.',
});

const PARENTING = event({
  n: 4,
  slug: 'e2e-positive-parenting-workshop',
  title: 'Positive Parenting Workshop - May',
  startsAt: '2031-05-09T13:30:00.000Z',
  endsAt: '2031-05-09T14:30:00.000Z',
  poster: '/design/events/arch-parenting.webp',
  summary: 'Understand your child better and handle challenges with confidence and kindness.',
  body: 'We will help you understand your child better, build a stronger connection, and handle challenges with confidence and kindness.',
});

/** Past: ended on 14 Nov 2026. */
const ENDED = event({
  n: 5,
  slug: 'e2e-sleep-workshop',
  title: 'Sleep and Stress Workshop - November',
  startsAt: '2026-11-14T13:30:00.000Z',
  endsAt: '2026-11-14T14:30:00.000Z',
  host: HOST,
  poster: '/design/events/poster-marital-conflict.webp',
  summary: 'Simple ways to sleep better when stress keeps you up.',
  body: 'A practical hour on sleep, stress and the habits that help.',
});

/** Cancelled (would have been 10 May 2031). */
const CANCELLED = event({
  n: 6,
  slug: 'e2e-exam-stress-workshop',
  title: 'Exam Stress Workshop - May',
  startsAt: '2031-05-10T05:30:00.000Z',
  endsAt: '2031-05-10T06:30:00.000Z',
  cancelled: true,
  host: HOST,
  poster: '/design/events/poster-marital-conflict.webp',
  summary: 'Calm ways to prepare for exams, for students and their parents.',
  body: 'An hour on exam nerves, study rhythm and rest.',
});

/** Live on the fixed clock: 09:30–10:30 IST, 8 Dec 2026 (FIXED_NOW is 10:00). */
const LIVE = event({
  n: 7,
  slug: 'e2e-live-workshop',
  title: 'Marital Conflict Workshop - December',
  startsAt: '2026-12-08T04:00:00.000Z',
  endsAt: '2026-12-08T05:00:00.000Z',
  host: HOST,
  poster: '/design/events/poster-marital-conflict.webp',
  summary: MARITAL.seo_description,
  body: MARITAL.cms_data.whatIsThis.body,
});

export const EVENT_SLUGS = {
  upcoming: MARITAL.slug, ended: ENDED.slug, cancelled: CANCELLED.slug, live: LIVE.slug, workshop: WORKSHOP_EVENT_SLUG,
};

/** The /events list: three upcoming (2031), one past, one cancelled. */
const LISTED = [MARITAL, PRE_MARITAL, PARENTING, ENDED, CANCELLED];
const BY_SLUG = new Map([...LISTED, LIVE, WORKSHOP_EVENT].map((e) => [e.slug, e]));

/** GET /event-pages/public → data (the list; `limit` as koott-b reads it). */
export const eventPageList = ({ limit } = {}) => (limit ? LISTED.slice(0, Number(limit)) : LISTED);

/** GET /event-pages/public/:slug → the row, or null (404). */
export const eventPageBySlug = (slug) => BY_SLUG.get(slug) || seoEventPage(slug) || null;

/** @deprecated story 12.2's name for the one editor-built page. */
export const workshopEventPage = (slug) => (slug === WORKSHOP_EVENT_SLUG ? WORKSHOP_EVENT : null);

// ---- registration (koott-b 6.4, eventRegistrationController) ----------------------

export const REGISTRATION_LINES = {
  registered: "Thank you — we've received your registration.",
  already: 'You are already registered.',
  cancelled: 'Your registration is cancelled.',
  notRegistered: 'You are not registered for this event.',
  notFound: 'Event not found.',
  notAUser: 'Event registration needs a Koott account.',
  eventCancelled: 'This event has been cancelled.',
  eventEnded: 'This event has ended.',
  noLink: 'Registration is not available for this event yet (session link missing). Please contact support or try again later.',
};

const refuse = (ctx, status, message, code) => ctx.raw(status, { success: false, message, ...(code ? { code } : {}) });
const ended = (row) => row.ends_at && Date.parse(row.ends_at) <= FIXED_NOW_MS;

/**
 * GET / POST / DELETE /events/:slug/registration, kept per mock instance in
 * ctx.state.registrations (slug → registeredAt). The mock's "now" is FIXED_NOW.
 */
export function eventRegistration(ctx) {
  const { user } = sessionUserOf(ctx);
  if (!user) return ctx.raw(401, { success: false, error: 'Unauthorized', message: 'Access token required' });
  if (user.role === 'psychologist') return refuse(ctx, 403, REGISTRATION_LINES.notAUser, 'NOT_A_USER_ACCOUNT');
  const row = eventPageBySlug(ctx.params.slug);
  if (!row || row.status !== 'published') return refuse(ctx, 404, REGISTRATION_LINES.notFound);
  const regs = (ctx.state.registrations = ctx.state.registrations || new Map());
  const key = `${user.id}:${row.slug}`;
  const answer = (status, message) => {
    const at = regs.get(key) || null;
    return ctx.raw(status, {
      success: true,
      ...(message ? { message } : {}),
      data: ctx.method === 'DELETE' ? { registered: false } : { registered: Boolean(at), registeredAt: at, joinUrl: at ? JOIN_LINK : null },
    }, ctx.method === 'GET' ? { 'Cache-Control': 'private, no-store' } : undefined);
  };
  if (ctx.method === 'GET') return answer(200);
  if (row.cancelled) return refuse(ctx, 409, REGISTRATION_LINES.eventCancelled, 'EVENT_CANCELLED');
  if (ctx.method === 'DELETE') {
    if (!regs.has(key)) return refuse(ctx, 404, REGISTRATION_LINES.notRegistered);
    regs.delete(key);
    return answer(200, REGISTRATION_LINES.cancelled);
  }
  if (ended(row)) return refuse(ctx, 409, REGISTRATION_LINES.eventEnded, 'EVENT_ENDED');
  if (!row.cms_data?.sessionJoinUrl) return refuse(ctx, 503, REGISTRATION_LINES.noLink);
  if (regs.has(key)) return answer(200, REGISTRATION_LINES.already);
  regs.set(key, new Date(FIXED_NOW_MS).toISOString());
  return answer(201, REGISTRATION_LINES.registered);
}

/** A registered answer, for a gate or journey override of GET /events/:slug/registration. */
export const REGISTERED = { registered: true, registeredAt: '2026-12-01T09:00:00.000Z', joinUrl: JOIN_LINK };
