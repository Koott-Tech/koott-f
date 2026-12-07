// The two therapist forms' values, checks and request bodies:
// - Edit profile / Link profile (the old page's inline EditTherapistModal):
//   PUT /admin/psychologists/:id, or POST /admin/psychologists to create and
//   link a profile when the row has none.
// - Add therapist (the old DoctorModal in "add" mode): POST /admin/psychologists.

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const CARD_INTRO_MAX = 220;

/** Edit / link: prefilled from the summary row, as before. */
export function profileFormValues(summaryRow) {
  const p = summaryRow?.psychologist || {};
  const name = String(summaryRow?.name || '');
  return {
    firstName: p.firstName || name.split(' ')[0] || '',
    lastName: p.lastName || name.split(' ').slice(1).join(' ') || '',
    email: p.email || summaryRow?.email || '',
    phone: p.phone || summaryRow?.phone || '',
    designation: p.designation || 'Psychologist',
    area_of_expertise: p.area_of_expertise || '',
    experience_years: p.experience_years || '',
    description: p.description || '',
    card_intro: p.card_intro || '',
    resetPassword: false,
    newPassword: '',
  };
}

export function validateProfile(v) {
  const email = String(v.email || '').trim();
  return {
    firstName: String(v.firstName || '').trim() ? null : 'Enter a first name.',
    email: !email ? 'Enter an email.' : EMAIL_RE.test(email) ? null : 'Enter a valid email.',
    designation: String(v.designation || '').trim() ? null : 'Enter a designation.',
    card_intro: String(v.card_intro || '').length > CARD_INTRO_MAX ? `Keep it to ${CARD_INTRO_MAX} characters.` : null,
  };
}

/**
 * The PUT (linked) or POST (link) body, as the old modal sent it. A new
 * password goes only with an edit, and only when one was typed.
 */
export function profileBody(v, { linked }) {
  const body = {
    first_name: v.firstName,
    last_name: v.lastName,
    email: v.email,
    phone: v.phone,
    designation: v.designation,
    area_of_expertise: v.area_of_expertise,
    experience_years: v.experience_years ? parseInt(v.experience_years, 10) : null,
    description: v.description,
    card_intro: String(v.card_intro || '').trim() || null,
  };
  if (linked && v.resetPassword && String(v.newPassword || '').trim()) body.password = String(v.newPassword).trim();
  return body;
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
  };
}

/** DoctorModal's required fields. */
export function validateAdd(v) {
  const email = String(v.email || '').trim();
  return {
    firstName: String(v.firstName || '').trim() ? null : 'First name is required',
    lastName: String(v.lastName || '').trim() ? null : 'Last name is required',
    email: !email ? 'Email is required' : EMAIL_RE.test(email) ? null : 'Enter a valid email',
    phone: String(v.phone || '').trim() ? null : 'Phone is required',
  };
}

/** Digits only, as the old phone field. */
export const phoneDigits = (s) => String(s || '').replace(/[^\d]/g, '');

/**
 * The POST body DoctorModal built in "add" mode: +91 before the number,
 * online always (offline too when ticked), the profile-page blocks trimmed
 * (empty → null, so the block stays hidden), and its empty password (the
 * server makes a temporary one and returns it once).
 */
export function addBody(v) {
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
  return body;
}
