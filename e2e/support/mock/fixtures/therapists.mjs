// Therapists: GET /public/psychologists (the list), /public/psychologists/by-slug/:slug,
// /public/psychologists/:id/details,
// /public/psychologists/:id/packages, /public/psychologists/order and
// /availability/public/psychologist/:id/slots.
//
// Fictional people. Photos are the design's placeholder avatars in /public, so
// nothing is fetched from off the machine. The first one (display_order 1) is
// the one the reference pages open: THERAPIST_SLUG.

import { FIXED_NOW_MS, addDays, istInstant } from '../clock.mjs';

const mk = (o) => ({
  name: `${o.first_name} ${o.last_name}`,
  card_intro: null,
  personality_traits: [],
  specialist_category: null,
  session_modes: ['online'],
  languages: ['Malayalam', 'English'],
  // koott-b 3.13: the voice intro (none here: the card plays its placeholder),
  // methods, and the Expertise values worked out from the conditions (some
  // therapists have none, as most real ones do today).
  voice_intro_url: null,
  therapy_methods: [],
  expertise: [],
  // koott-b D0.1 (0054): Role and Degree, empty when unset (the Expertise pane, D5.1).
  qualifications: { roles: [], degrees: [] },
  ...o,
  short_description: o.description.length > 160 ? `${o.description.slice(0, 157)}...` : o.description,
});

export const THERAPISTS = [
  mk({
    id: 'a3f1c2d4-1111-4a6b-9c01-000000000001',
    first_name: 'Meera',
    qualifications: { roles: ['Clinical Psychologist'], degrees: ['M.Phil'] },
    expertise: ['anxiety-disorders', 'depressive-disorders', 'relationship-skills', 'overthinking', 'sleep-disorders'],
    therapy_methods: ['cbt', 'act'],
    last_name: 'Nair',
    designation: 'Clinical Psychologist',
    experience_years: 9,
    cover_image_url: '/avatars/maria-lubin.webp',
    price: 1500,
    display_order: 1,
    area_of_expertise: ['anxiety', 'depression', 'relationships', 'stress-burnout', 'overthinking', 'self-esteem', 'sleep'],
    description:
      'I work with adults who feel stuck in worry, low mood or old patterns in their relationships. Sessions are a calm, unhurried place to make sense of what is happening and to practise small changes that last.',
    session_modes: ['online', 'in_person'],
  }),
  mk({
    id: 'a3f1c2d4-1111-4a6b-9c01-000000000002',
    first_name: 'Arjun',
    qualifications: { roles: ['Counsellor'], degrees: [] },
    last_name: 'Varma',
    designation: 'Counselling Psychologist',
    experience_years: 6,
    cover_image_url: '/avatars/michael-ekstrom.webp',
    price: 1200,
    display_order: 2,
    area_of_expertise: ['career', 'stress-burnout', 'anger', 'life-transitions'],
    description: 'Practical, warm sessions for work stress, big decisions and the anger that comes with feeling unheard.',
  }),
  mk({
    id: 'a3f1c2d4-1111-4a6b-9c01-000000000003',
    first_name: 'Lakshmi',
    qualifications: { roles: ['Psychiatrist'], degrees: ['MBBS', 'MD'] },
    expertise: ['depressive-disorders', 'bipolar-disorder', 'ocd', 'sleep-disorders'],
    therapy_methods: ['medication-management'],
    last_name: 'Pillai',
    designation: 'Psychiatrist',
    experience_years: 12,
    cover_image_url: '/avatars/livia-saris.webp',
    price: 2000,
    display_order: 3,
    area_of_expertise: ['bipolar', 'depression', 'ocd', 'sleep'],
    description: 'Medication reviews and psychiatric care alongside therapy, explained in plain words.',
  }),
  mk({
    id: 'a3f1c2d4-1111-4a6b-9c01-000000000004',
    first_name: 'Rahul',
    qualifications: { roles: ['Clinical Psychologist'], degrees: ['M.Phil', 'PhD'] },
    expertise: ['anxiety-disorders', 'relationship-skills', 'sexual-dysfunctions'],
    therapy_methods: ['cbt'],
    last_name: 'Menon',
    designation: 'Clinical Psychologist',
    experience_years: 7,
    cover_image_url: '/avatars/john-clarkson.webp',
    price: 1500,
    display_order: 4,
    area_of_expertise: ['sexual-health', 'intimacy', 'relationships', 'anxiety'],
    description: 'A safe space for questions about sex, intimacy and closeness, for individuals and couples.',
  }),
  mk({
    id: 'a3f1c2d4-1111-4a6b-9c01-000000000005',
    first_name: 'Anjali',
    qualifications: { roles: ['Child Psychologist'], degrees: ['M.Phil'] },
    last_name: 'Thomas',
    designation: 'Child Psychologist',
    experience_years: 5,
    cover_image_url: '/avatars/kianna-vaccaro.webp',
    price: 1300,
    display_order: 5,
    area_of_expertise: ['child-adolescent', 'parenting', 'adhd', 'learning-academic'],
    description: 'Play-based work with children and clear, kind guidance for the parents around them.',
  }),
  mk({
    id: 'a3f1c2d4-1111-4a6b-9c01-000000000006',
    first_name: 'Joseph',
    expertise: ['grief-and-loss', 'loneliness', 'trauma'],
    last_name: 'Kurian',
    designation: 'Psychologist',
    experience_years: 4,
    cover_image_url: '/avatars/jaydon-aminoff.webp',
    price: 1000,
    display_order: 6,
    area_of_expertise: ['grief', 'loneliness', 'trauma'],
    description: 'Gentle support through loss, loneliness and the things that are hard to say out loud.',
  }),
];

/**
 * People koott-b hides from the public site (story 2.4, psychologists.shown_on_site false), so
 * in no public answer. Their ids answer only their own clients (fixtures/ownTherapists.mjs).
 * The first is working; the second is switched off too (is_active false); the third is working
 * and has a stored address that is not their name.
 */
export const HIDDEN_THERAPISTS = [
  mk({
    id: 'a3f1c2d4-1111-4a6b-9c01-000000000007',
    first_name: 'Devika',
    last_name: 'Raman',
    designation: 'Counselling Psychologist',
    experience_years: 8,
    cover_image_url: '/avatars/kianna-vaccaro.webp',
    price: 1400,
    display_order: 7,
    area_of_expertise: ['anxiety', 'relationships'],
    description: 'Quiet, steady sessions for people carrying too much at once.',
  }),
  mk({
    id: 'a3f1c2d4-1111-4a6b-9c01-000000000008',
    first_name: 'Nikhil',
    last_name: 'Das',
    designation: 'Psychologist',
    experience_years: 3,
    cover_image_url: '/avatars/john-clarkson.webp',
    price: 1100,
    display_order: 8,
    area_of_expertise: ['stress-burnout'],
    description: 'Practical help with work stress.',
    is_active: false,
  }),
  mk({
    id: 'a3f1c2d4-1111-4a6b-9c01-000000000009',
    first_name: 'Leena',
    last_name: 'Mathew',
    slug: 'dr-leena-mathew',
    designation: 'Clinical Psychologist',
    experience_years: 11,
    cover_image_url: '/avatars/kianna-vaccaro.webp',
    price: 1500,
    display_order: 9,
    area_of_expertise: ['depression'],
    description: 'Careful, unhurried work with low mood.',
  }),
];
export const hiddenById = (id) => HIDDEN_THERAPISTS.find((t) => t.id === id) || null;

/** The slug rule of lib/therapistSlug.js ("Meera Nair" → "meera-nair"). */
export const slugOf = (t) => `${t.first_name}-${t.last_name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** The therapist the reference pages open (/service-page/meera-nair, /book/meera-nair). */
export const THERAPIST = THERAPISTS[0];
export const THERAPIST_SLUG = slugOf(THERAPIST);

export const byId = (id) => THERAPISTS.find((t) => t.id === id) || hiddenById(id);

/**
 * Shown on the site but switched off (koott-b `bookable: false`, story 2.4): Arjun Varma,
 * while the `arjunOff` switch is on. Everyone else on the list takes bookings.
 */
export const SWITCHED_OFF = THERAPISTS[1];
export const isOff = (t, state) => t.is_active === false || (t.id === SWITCHED_OFF.id && Boolean(state?.switches?.arjunOff));

/** koott-b's refusals (utils/bookableTherapist.js): a new booking (404), and one from a package already paid for (409). */
export const NOT_BOOKABLE = { success: false, code: 'THERAPIST_NOT_BOOKABLE', message: 'This therapist is not taking bookings right now. Please choose another therapist, or talk to our team.' };
export const NO_LONGER_PACKAGE = { success: false, code: 'THERAPIST_NO_LONGER_AVAILABLE', message: 'Your therapist is no longer taking sessions. Please contact our team to move your remaining sessions to another therapist.' };

/**
 * A therapist as staff left them in this mock (fixtures/staffTherapists.mjs: PUT
 * /admin/psychologists/:id keeps `state.therapistEdits[id]`): the voice intro staff
 * uploaded. Without edits (the gate, every read before a save) the record as it is.
 */
export const withStaffEdits = (t, state) => {
  const edit = state?.therapistEdits?.[t.id];
  return edit && 'voice_intro_url' in edit ? { ...t, voice_intro_url: edit.voice_intro_url || null } : t;
};

/** GET /public/psychologists → data */
export const psychologistList = (state) => ({
  psychologists: THERAPISTS.map((t) => ({ ...withStaffEdits(t, state), ...(isOff(t, state) ? { bookable: false } : {}) })),
  cache_version: 1,
});

/**
 * GET /public/psychologists/by-slug/:slug → data, or null (404). As koott-b after
 * migration 0041: a list record plus `slug`, `seo_title`, `seo_description` and
 * `bookable`. These six have no live koott.in page, so their slug is the name's
 * and there is no SEO copy (the profile keeps "{Name} | Koott"); all bookable.
 */
export function psychologistBySlug(slug) {
  const want = String(slug || '').toLowerCase();
  const t = THERAPISTS.find((x) => slugOf(x) === want);
  return t ? { psychologist: { ...t, slug: slugOf(t), seo_title: null, seo_description: null, bookable: true } } : null;
}

/**
 * Meera's short line per concern (koott-b `concern_lines`, story 3.13: only lines
 * naming an active condition, as { condition, line }). Seven, so the profile shows
 * six and the round button for the rest (story 3.2); the other five have none.
 */
const CONCERN_LINES = {
  [THERAPIST.id]: [
    ['anxiety', 'I feel constant anxiety, excessive worry, or overwhelmed by my daily tasks.'],
    ['depression', 'My mood is persistently low, empty, and I struggle to find joy in things I used to love.'],
    ['relationships', 'I am facing relationship conflicts, marital strain, or differences within my family.'],
    ['stress-burnout', 'I struggle with job stress, lack of job satisfaction, or workplace burnout.'],
    ['overthinking', 'I replay conversations and decisions long after they are over.'],
    ['self-esteem', 'I am hard on myself and rarely feel good enough.'],
    ['sleep', 'My mind races at night and I wake up tired.'],
  ].map(([condition, line]) => ({ condition, line })),
};

// Joseph's videos are at YouTube, with stills from YouTube's own address, as staff may paste
// them: neither is asked for before a tap (youtube.journey.mjs, story 6.2).
const VIDEOS = {
  'a3f1c2d4-1111-4a6b-9c01-000000000006': {
    intro_video_url: 'https://youtu.be/e2eIntro001',
    intro_video_thumb: 'https://img.youtube.com/vi/e2eIntro001/hqdefault.jpg',
    profile_videos: [{ title: 'On grief', url: 'https://www.youtube.com/watch?v=e2eGrief001', thumb: 'https://i.ytimg.com/vi/e2eGrief001/hqdefault.jpg' }],
    profile_media: [{ type: 'video', title: 'On loneliness', url: 'https://youtu.be/e2eLonely01', thumb: 'https://img.youtube.com/vi/e2eLonely01/hqdefault.jpg' }],
  },
};

/** GET /public/psychologists/:id/details → data (the full record the profile reads). */
export function psychologistDetails(id) {
  const t = byId(id);
  if (!t) return null;
  return {
    psychologist: {
      ...t,
      languages_json: t.languages,
      registration_number: `RCI A${String(40000 + t.display_order * 1117)}`,
      ug_college: 'BA Psychology, St. Teresa’s College, Ernakulam',
      pg_college: 'MSc Clinical Psychology, University of Kerala',
      mphil_college: t.designation.startsWith('Clinical') ? 'M.Phil Clinical Psychology, NIMHANS' : null,
      phd_college: null,
      approaches: [
        { title: 'Cognitive Behavioural Therapy', note: 'Noticing the thoughts behind a feeling, and testing them gently.' },
        { title: 'Acceptance and Commitment Therapy', note: 'Making room for hard feelings while moving towards what matters.' },
        { title: 'Mindfulness-based therapy', note: null },
        { title: 'Solution-focused therapy', note: null },
      ],
      faq_question_1: 'What happens in the first session?',
      faq_answer_1: 'We talk about what brought you here and what you would like to be different. There is no pressure to share everything at once.',
      faq_question_2: 'How many sessions will I need?',
      faq_answer_2: 'Most people notice a change within six to eight sessions. We review together as we go.',
      faq_question_3: 'Is what I say private?',
      faq_answer_3: 'Yes. What you share stays between us, except where someone’s safety is at risk.',
      intro_video_url: null,
      profile_videos: [],
      profile_media: [],
      concern_lines: CONCERN_LINES[t.id] || [],
      ...VIDEOS[t.id],
    },
  };
}

/**
 * GET /public/services/prices (koott-b D0.2) → the body: each service's lowest price
 * among the therapists offering it, read from the packages below (individual and
 * couple from the therapists, psychiatry from the psychiatrists' 30-min consult);
 * null where nobody offers it, which hides "From ₹" (H5).
 */
export function servicePrices() {
  const lowest = (type) => {
    const prices = THERAPISTS.flatMap((t) => psychologistPackages(t.id).packages)
      .filter((r) => r.package_type === type).map((r) => Number(r.price));
    return prices.length ? Math.min(...prices) : null;
  };
  return {
    success: true,
    data: {
      currency: 'INR',
      prices: {
        individual: lowest('individual'), couple: lowest('couple'), psychiatry: lowest('psychiatry_30'),
        child: null, sexual: null, parenting: null, elderly: null, assessment: null,
      },
    },
  };
}

/** GET /public/psychologists/:id/packages → data */
export function psychologistPackages(id, state) {
  const t = byId(id);
  if (!t) return { packages: [] };
  const p = Number(t.price);
  const psychiatry = /psychiatr/i.test(t.designation);
  const rows = psychiatry
    ? [
        { package_type: 'psychiatry_30', session_count: 1, price: p },
        { package_type: 'psychiatry_15', session_count: 1, price: Math.round(p * 0.6) },
      ]
    : [
        { package_type: 'individual', session_count: 1, price: p },
        { package_type: 'package_3', session_count: 3, price: p * 3 - 300 },
        { package_type: 'package_6', session_count: 6, price: p * 6 - 900 },
        { package_type: 'couple', session_count: 1, price: p + 1000 },
        { package_type: 'couple_package_3', session_count: 3, price: (p + 1000) * 3 - 500 },
      ];
  // A validity staff saved (PUT /admin/psychologists/:id, fixtures/staffTherapists.mjs).
  const saved = state?.packageValidity || {};
  return {
    packages: rows.map((r, i) => {
      const pkgId = `${t.id.slice(0, 8)}-pkg-${i + 1}`;
      return {
        id: pkgId,
        psychologist_id: t.id,
        name: r.session_count > 1 ? `${r.session_count} sessions` : 'Single session',
        is_active: true,
        // koott-b 3.14: a pack's validity in days (null: no limit); singles have none.
        validity_days: pkgId in saved ? saved[pkgId] : r.session_count > 1 ? 90 : null,
        ...r,
      };
    }),
  };
}

/**
 * GET /public/psychologists/order → data: soonest first; the first is free within
 * the hour. `availability` (3.13): free starts today / tomorrow / this week,
 * matching the next free start (the first three today, the next two tomorrow,
 * the last later this week).
 */
export function psychologistOrder() {
  const minutes = [25, 150, 300, 1560, 1680, 3000];
  const today = [true, true, true, false, false, false];
  const tomorrow = [true, false, true, true, true, false];
  return {
    order: THERAPISTS.map((t, i) => ({
      id: t.id,
      nextAvailableAt: new Date(FIXED_NOW_MS + minutes[i] * 60_000).toISOString(),
      slotsOnDay: [3, 2, 4, 1, 2, 3][i],
      availability: { today: today[i], tomorrow: tomorrow[i], thisWeek: true },
    })),
  };
}

/** The IST start times offered on each working day (Sundays off). */
export const SLOT_TIMES = ['09:00:00', '10:30:00', '12:00:00', '15:00:00', '16:30:00', '18:00:00', '19:30:00'];

/**
 * GET /availability/public/psychologist/:id/slots?startDate&endDate&type → data.
 * The same times every working day, so the answer depends only on the dates asked for.
 */
export function psychologistSlots(id, { startDate, endDate } = {}) {
  if (!byId(id) || !startDate || !endDate) return { days: [] };
  const days = [];
  for (let d = startDate; d <= endDate && days.length < 62; d = addDays(d, 1)) {
    if (new Date(`${d}T00:00:00Z`).getUTCDay() === 0) continue;
    days.push({ date: d, slots: SLOT_TIMES.map((time) => ({ time, startsAt: istInstant(d, time) })) });
  }
  return { days };
}

/**
 * GET /availability/psychologist/:id/range?startDate&endDate → data, as koott-b's
 * routes/availability.js wraps it (`successResponse({ message, data })`, so the
 * days sit at data.data). The listing pages (/online-child-psychologist, /ads,
 * /therapist-profile) only show "next availability" from it; the walk in
 * frame.journey.mjs needs an answer, not slots, so the range is empty.
 */
export const psychologistRange = () => ({ message: 'Availability range retrieved successfully', data: [] });

/** GET /public/psychologists/cache-version → data (koott-b server.js): the listing's local-cache key. */
export const psychologistCacheVersion = () => ({ cache_version: 1, timestamp: FIXED_NOW_MS });
