// The two therapist forms' values, checks and request bodies:
// - Edit profile / Link profile (the old page's inline EditTherapistModal):
//   PUT /admin/psychologists/:id, or POST /admin/psychologists to create and
//   link a profile when the row has none.
// - Add therapist (the old DoctorModal in "add" mode): POST /admin/psychologists.

import { detailBody, detailErrors, detailFieldOf, detailValues } from './profileDetails';
import { isRemoved, priceBody, priceErrors, priceValues } from './planFields';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const CARD_INTRO_MAX = 220;

/* The fields koott-b 3.13 / 3.14 added (stories 3.13 and 3.14, requirement 7). Limits and
   wording are koott-b's own (utils/voiceIntro.js, routes/admin.js, utils/packageValidity.js),
   so the form refuses what koott-b would, in the same words. */
export const VOICE_TYPES = ['audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/ogg', 'audio/webm'];
export const VOICE_ACCEPT = ['.mp3', '.m4a', '.aac', '.ogg', '.webm', ...VOICE_TYPES].join(',');
export const VOICE_MAX_BYTES = 10 * 1024 * 1024;
export const VOICE_TYPE_MESSAGE = 'Upload an MP3, M4A, AAC, OGG or WebM audio file.';
export const VOICE_SIZE_MESSAGE = 'Audio files can be up to 10 MB.';
export const CONCERN_LINES_MAX = 5000;
export const VALIDITY_MAX_DAYS = 730;
export const VALIDITY_HINT = 'Days a bought package stays valid, shown to the client. Leave empty for no limit.';
export const VALIDITY_MESSAGE = 'Validity must be a whole number of days from 1 to 730, or empty.';

/** The form key of one package's validity field. */
export const validityKey = (pkg) => `validity_${pkg.id}`;

/**
 * The packages whose validity this form can set: active, more than one session, with the
 * name and a price. Couple, psychiatry and Wix-era `package` packs are included: that PUT keeps a
 * sent package's stored type (koott-b a089225, H68).
 */
export function validityPackages(packages) {
  return (Array.isArray(packages) ? packages : [])
    .filter((p) => p && p.id && p.is_active !== false && Number(p.session_count) > 1 && p.name && Number(p.price) > 0)
    .map((p) => {
      const days = p.validity_days;
      return {
        id: String(p.id),
        name: String(p.name),
        sessions: Number(p.session_count),
        price: Number(p.price),
        saved: days === null || days === undefined || days === '' ? '' : String(days),
      };
    })
    .sort((a, b) => a.sessions - b.sessions);
}

/** A stored audio link's file name, for the field ("<uuid>.m4a"). */
export const fileNameOf = (url) => {
  try {
    return decodeURIComponent(new URL(url, 'http://site.invalid').pathname.split('/').pop() || '') || 'Voice intro';
  } catch {
    return 'Voice intro';
  }
};

/**
 * Edit / link: prefilled from the summary row, as before. For a linked therapist,
 * `extras` ({ raw, packages } from loadProfileExtras) adds the voice intro, the concern
 * lines and each package's validity. `extras.raw` is the psychologist's stored row
 * (GET /admin/psychologists): null when it didn't load, or a database without
 * migration 0048 (no voice_intro_url column); `extras.packages` null when they didn't
 * load. A part that isn't there is neither shown nor sent. `prices`: with the price of a
 * session and the plans (planFields.js), for whom may enter them.
 */
export function profileFormValues(summaryRow, extras = null, { prices = false } = {}) {
  const p = summaryRow?.psychologist || {};
  const name = String(summaryRow?.name || '');
  const raw = extras?.raw && Object.prototype.hasOwnProperty.call(extras.raw, 'voice_intro_url') ? extras.raw : null;
  const voiceUrl = raw?.voice_intro_url ? String(raw.voice_intro_url) : '';
  const concern = raw?.concern_lines ? String(raw.concern_lines) : '';
  const email = p.email || summaryRow?.email || '';
  const phone = p.phone || summaryRow?.phone || '';
  return {
    firstName: p.firstName || name.split(' ')[0] || '',
    lastName: p.lastName || name.split(' ').slice(1).join(' ') || '',
    email,
    phone,
    designation: p.designation || 'Psychologist',
    area_of_expertise: p.area_of_expertise || '',
    experience_years: p.experience_years || '',
    description: p.description || '',
    card_intro: p.card_intro || '',
    resetPassword: false,
    newPassword: '',
    // Read-only context for the form and the body (never edited, so never dirty).
    extras: { profile: Boolean(raw) },
    stored: {
      firstName: p.firstName,
      lastName: p.lastName,
      email,
      phone,
      designation: p.designation,
      area_of_expertise: p.area_of_expertise,
      experience_years: p.experience_years,
      description: p.description,
      card_intro: p.card_intro,
    },
    voice_saved: voiceUrl,
    concern_saved: concern,
    // The fields.
    voice_intro: voiceUrl ? { url: voiceUrl, name: fileNameOf(voiceUrl) } : null,
    concern_lines: concern,
    ...detailValues(raw),
    ...planValues(extras, { prices }),
  };
}

/** The plans' part of the form, as they are stored: their validity and, with `prices`, the prices. */
export function planValues(extras, { prices = false } = {}) {
  const pkgs = extras && Array.isArray(extras.packages) ? validityPackages(extras.packages) : null;
  return {
    packageRows: pkgs, // null: not loaded
    ...Object.fromEntries((pkgs || []).map((pkg) => [validityKey(pkg), pkg.saved])),
    ...(prices && extras && priceValues(extras.raw, extras.packages)),
  };
}

/** A validity as typed: '' (none) or a whole number from 1 to 730; undefined when it is neither. */
export function parseValidity(value) {
  const t = String(value ?? '').trim();
  if (!t) return null;
  if (!/^\d+$/.test(t)) return undefined;
  const n = Number(t);
  return n >= 1 && n <= VALIDITY_MAX_DAYS ? n : undefined;
}

export function validateProfile(v) {
  const email = String(v.email || '').trim();
  const errors = {
    firstName: String(v.firstName || '').trim() ? null : 'Enter a first name.',
    email: !email ? 'Enter an email.' : EMAIL_RE.test(email) ? null : 'Enter a valid email.',
    designation: String(v.designation || '').trim() ? null : 'Enter a designation.',
    card_intro: String(v.card_intro || '').length > CARD_INTRO_MAX ? `Keep it to ${CARD_INTRO_MAX} characters.` : null,
  };
  if (v.extras?.profile && String(v.concern_lines || '').trim().length > CONCERN_LINES_MAX) {
    errors.concern_lines = `Concern lines can be up to ${CONCERN_LINES_MAX} characters.`;
  }
  (v.packageRows || []).forEach((pkg) => {
    if (!isRemoved(v, pkg.id) && parseValidity(v[validityKey(pkg)]) === undefined) errors[validityKey(pkg)] = VALIDITY_MESSAGE;
  });
  return { ...errors, ...detailErrors(v), ...planErrors(v) };
}

const planErrors = (v) => priceErrors(v, (value) => (parseValidity(value) === undefined ? VALIDITY_MESSAGE : null));

/** The plain fields as koott-b takes them. */
const profileFields = (v) => ({
  first_name: v.firstName,
  last_name: v.lastName,
  email: v.email,
  phone: v.phone,
  designation: v.designation,
  area_of_expertise: v.area_of_expertise,
  experience_years: v.experience_years ? parseInt(v.experience_years, 10) : null,
  description: v.description,
  card_intro: String(v.card_intro || '').trim() || null,
});

/** The packages whose validity changed: the id and the validity. Never the stored price, which can be another one by now. */
function changedPackages(v, tried = []) {
  return (v.packageRows || [])
    .filter((pkg) => !isRemoved(v, pkg.id))
    .filter((pkg) => String(v[validityKey(pkg)] ?? '').trim() !== pkg.saved || tried.some((p) => p.id === pkg.id && 'validity_days' in p))
    .map((pkg) => ({
      id: pkg.id,
      validity_days: parseValidity(v[validityKey(pkg)]) ?? null,
    }));
}

/**
 * koott-b's 400 INVALID_THERAPIST_FIELD { field } → the error on this form's field
 * (the voice intro, the concern lines, or the first package whose validity changed).
 */
export function fieldErrorOf(error, v) {
  const field = error?.body?.field;
  if (error?.code !== 'INVALID_THERAPIST_FIELD' || !field) return null;
  if (field === 'voice_intro_url') return 'voice_intro';
  if (field === 'concern_lines') return 'concern_lines';
  if (field === 'validity_days') {
    const first = (v.packageRows || []).find((pkg) => !isRemoved(v, pkg.id) && String(v[validityKey(pkg)] ?? '').trim() !== pkg.saved);
    return first ? validityKey(first) : null;
  }
  return detailFieldOf(v, field);
}

/**
 * The PUT (linked) or POST (link) body. An edit sends only what differs from what the
 * form was opened with: koott-b leaves the rest as it is, so an old value on the screen
 * (saved meanwhile by somebody else, or by a save that was refused halfway) is never
 * written back. What the form fills in for an empty field (a name from the full name,
 * "Psychologist") is saved with any edit, as before. `tried`: the body of an earlier,
 * refused save of the same form; its fields go again, since koott-b may have saved them.
 * A new password goes only with an edit, and only when one was typed. The voice intro, the
 * concern lines and the packages' validity go only when they loaded and changed ('' removes
 * the voice intro / the lines).
 */
export function profileBody(v, { linked, tried = {} }) {
  const body = profileFields(v);
  if (linked && v.stored) {
    const before = profileFields(v.stored);
    for (const key of Object.keys(body)) if (!(key in tried) && (body[key] ?? '') === (before[key] ?? '')) delete body[key];
  }
  if (linked && v.resetPassword && String(v.newPassword || '').trim()) body.password = String(v.newPassword).trim();
  if (linked && v.extras?.profile) {
    const url = v.voice_intro?.url || '';
    if (url !== v.voice_saved || 'voice_intro_url' in tried) body.voice_intro_url = url;
    Object.assign(body, detailBody(v, tried));
    if (String(v.concern_lines || '') !== v.concern_saved || 'concern_lines' in tried) body.concern_lines = String(v.concern_lines || '');
  }
  if (linked) {
    const { packages, ...price } = priceBody(v, { parseValidity });
    Object.assign(body, price);
    if (v.packageRows) {
      for (const change of changedPackages(v, tried.packages)) {
        const plan = packages.find((p) => p.id === change.id);
        if (plan) Object.assign(plan, change);
        else packages.push(change);
      }
      if (packages.length) body.packages = packages;
    }
  }
  return body;
}

/** koott-b's answers to a save that has nothing more to tell. */
const PLAIN_SAVES = ['Psychologist updated successfully', 'Psychologist created successfully', 'Saved.'];

/**
 * What koott-b says about a save beyond "saved", in its own words, or null: a plan it left at its
 * price, or one it did not save (koott-b utils/therapistPlans.js). Staff have to read it.
 */
export function savedNote(res) {
  const message = typeof res?.message === 'string' ? res.message.trim() : '';
  return message && !PLAIN_SAVES.includes(message) ? message : null;
}

/* ------------------------------------------------------------- add form */

export const PROFILE_BLOCKS = [
  'registration_number',
  'intro_video_url',
  'intro_video_thumb',
  'approaches',
  'profile_videos',
  'profile_media',
];

export function addFormValues() {
  return {
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    designation: '',
    offersOffline: false,
    coverImage: null, // { url, name } once uploaded
    registration_number: '',
    intro_video_url: '',
    intro_video_thumb: '',
    approaches: '',
    profile_videos: '',
    profile_media: '',
    // The price of a session and the plans, all empty: both can wait (story 5.3).
    ...priceValues({ individual_session_price: null }, []),
  };
}

/** DoctorModal's required fields. */
export function validateAdd(v, { prices = false } = {}) {
  const email = String(v.email || '').trim();
  return {
    firstName: String(v.firstName || '').trim() ? null : 'First name is required',
    lastName: String(v.lastName || '').trim() ? null : 'Last name is required',
    email: !email ? 'Email is required' : EMAIL_RE.test(email) ? null : 'Enter a valid email',
    phone: String(v.phone || '').trim() ? null : 'Phone is required',
    ...(prices && planErrors(v)),
  };
}

/** Digits only, as the old phone field. */
export const phoneDigits = (s) => String(s || '').replace(/[^\d]/g, '');

/**
 * The POST body DoctorModal built in "add" mode: +91 before the number,
 * online always (offline too when ticked), the profile-page blocks trimmed
 * (empty → null, so the block stays hidden), and its empty password (the
 * server makes a temporary one and returns it once). `prices`: with the price of a session
 * and the plans, when they were typed.
 */
export function addBody(v, { prices = false } = {}) {
  const url = v.coverImage?.url || (typeof v.coverImage === 'string' ? v.coverImage : null);
  const body = {
    first_name: v.firstName,
    last_name: v.lastName,
    email: v.email,
    phone: `+91${v.phone}`,
    designation: String(v.designation || '').trim() || null,
    cover_image_url: url && !url.startsWith('data:') ? url : undefined,
    session_modes: v.offersOffline ? ['online', 'offline'] : ['online'],
    password: '',
  };
  PROFILE_BLOCKS.forEach((k) => {
    body[k] = String(v[k] || '').trim() || null;
  });
  if (prices) {
    const { packages, ...price } = priceBody(v, { parseValidity });
    Object.assign(body, price, packages.length && { packages });
  }
  return body;
}
