// The staff Therapists page and its Edit profile form (stories 3.13 / 3.14,
// requirement 7): the reads it makes and the writes it sends, in koott-b's shapes
// (3.13 / 3.14 Status, "Response shapes").
//   GET  /admin/therapists/summary     → { therapists: [summary row], summary }
//   GET  /admin/therapist-groups       → { ready, groups, therapists: [{ id, groupId, active }] }
//   GET  /admin/psychologists          → [stored row] (select *: voice_intro_url, concern_lines)
//   POST /admin/upload/audio           → { success, url, bucket, path } at the top level (not under data)
//   PUT  /admin/psychologists/:id      → koott-b's checks (400 INVALID_THERAPIST_FIELD { field }),
//                                        then the edits kept in state: state.therapistEdits[id]
//                                        (voice_intro_url, concern_lines) and state.packageValidity[pkgId],
//                                        which the public reads (fixtures/therapists.mjs) answer from.
//                                        A pack keeps its stored type (couple, psychiatry too), as
//                                        koott-b does since a089225 (H68).
// The six fixture therapists; nothing here is a real person.

import { THERAPISTS, byId } from './therapists.mjs';

/** Where the mocked upload "stores" a voice intro: the journeys' Supabase mock serves it (supabase.mjs). */
export const VOICE_UPLOAD_PATH = '5f0e2c1a-0000-4000-8000-00000000a0d1.m4a';
export const VOICE_UPLOAD_URL = `/api/images/therapist-voice/${VOICE_UPLOAD_PATH}`;

const editsOf = (state, id) => state?.therapistEdits?.[id] || {};

/** GET /admin/therapists/summary → data */
export const therapistsSummary = () => ({
  therapists: THERAPISTS.map((t) => ({
    name: t.name,
    email: `${t.first_name.toLowerCase()}@e2e.test`,
    phone: '+919000000000',
    bookingsCount: 0,
    completedCount: 0,
    revenue: 0,
    latestBookingAt: null,
    psychologist: {
      id: t.id,
      email: `${t.first_name.toLowerCase()}@e2e.test`,
      firstName: t.first_name,
      lastName: t.last_name,
      phone: '+919000000000',
      designation: t.designation,
      cover_image_url: t.cover_image_url,
      description: t.description,
      card_intro: t.card_intro,
      experience_years: t.experience_years,
      area_of_expertise: t.area_of_expertise.join(', '),
      google_calendar_connected: false,
    },
  })),
  summary: { unassignedBookings: 0, psychologistsTableCount: THERAPISTS.length },
});

/** GET /admin/therapist-groups → data */
export const therapistGroups = () => ({
  ready: true,
  groups: [],
  therapists: THERAPISTS.map((t) => ({ id: t.id, groupId: null, active: true, designation: t.designation })),
});

/** GET /admin/psychologists → data (an array, as koott-b's successResponse(transformedData)) */
export const storedPsychologists = (state) => THERAPISTS.map((t) => {
  const e = editsOf(state, t.id);
  return {
    id: t.id,
    psychologist_id: t.id,
    name: t.name,
    first_name: t.first_name,
    last_name: t.last_name,
    email: `${t.first_name.toLowerCase()}@e2e.test`,
    designation: t.designation,
    individual_session_price: t.price,
    voice_intro_url: 'voice_intro_url' in e ? e.voice_intro_url : t.voice_intro_url,
    concern_lines: 'concern_lines' in e ? e.concern_lines : null,
    google_calendar_connected: false,
  };
});

/** POST /admin/upload/audio → koott-b's top-level answer (a test overrides it for a refusal). */
export const uploadAudio = (ctx) => ctx.raw(200, {
  success: true, url: VOICE_UPLOAD_URL, bucket: 'therapist-voice', path: VOICE_UPLOAD_PATH,
});

const invalid = (ctx, field, message) => ctx.raw(400, { success: false, code: 'INVALID_THERAPIST_FIELD', field, message });

/** koott-b's voiceIntroUrlInput: the address on the site that the upload answers (8.3), or an https:// link; '' → null. */
function voiceUrl(value) {
  if (value === null || value === undefined) return { value: null };
  if (typeof value !== 'string') return { error: 'The voice intro must be a link.' };
  const v = value.trim();
  if (!v) return { value: null };
  if (/^\/api\/images\/therapist-voice\/[^/?#]+$/.test(v)) return { value: v };
  try {
    const u = new URL(v);
    return u.protocol === 'https:' && u.hostname ? { value: u.href } : { error: 'The voice intro must be an https:// link.' };
  } catch {
    return { error: 'The voice intro must be an https:// link.' };
  }
}

/** koott-b's parseValidityDays: 1–730 (number or digits), '' / null → null. */
function validity(value) {
  if (value === null || (typeof value === 'string' && value.trim() === '')) return { value: null };
  const n = typeof value === 'number' ? value : /^\d+$/.test(String(value).trim()) ? Number(String(value).trim()) : NaN;
  return Number.isInteger(n) && n >= 1 && n <= 730
    ? { value: n }
    : { error: 'Validity must be a whole number of days from 1 to 730, or empty.' };
}

/** PUT /admin/psychologists/:id → koott-b's checks, then the edits kept in state. */
export function updatePsychologist(ctx) {
  const t = byId(ctx.params.id);
  if (!t) return ctx.raw(404, { success: false, message: 'Psychologist not found' });
  const body = ctx.body || {};
  const edit = {};
  if (body.voice_intro_url !== undefined) {
    const c = voiceUrl(body.voice_intro_url);
    if (c.error) return invalid(ctx, 'voice_intro_url', c.error);
    edit.voice_intro_url = c.value;
  }
  if (body.concern_lines !== undefined) {
    if (body.concern_lines !== null && typeof body.concern_lines !== 'string') return invalid(ctx, 'concern_lines', 'Concern lines must be text.');
    const v = String(body.concern_lines || '').replace(/\r\n/g, '\n').trim();
    if (v.length > 5000) return invalid(ctx, 'concern_lines', 'Concern lines can be up to 5000 characters.');
    edit.concern_lines = v || null;
  }
  const days = {};
  for (const pkg of Array.isArray(body.packages) ? body.packages : []) {
    if (!pkg || !Object.prototype.hasOwnProperty.call(pkg, 'validity_days')) continue;
    const c = validity(pkg.validity_days);
    if (c.error) return invalid(ctx, 'validity_days', c.error);
    days[pkg.id] = c.value;
  }
  ctx.state.therapistEdits = { ...ctx.state.therapistEdits, [t.id]: { ...editsOf(ctx.state, t.id), ...edit } };
  ctx.state.packageValidity = { ...ctx.state.packageValidity, ...days };
  return ctx.raw(200, { success: true, message: 'Psychologist updated successfully', data: { psychologist: { id: t.id, ...edit } } });
}
