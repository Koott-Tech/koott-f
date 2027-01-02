// A therapist's own public profile (koott-b utils/profileChanges.js): which fields are live at once, the
// values of the two forms, and what goes to PUT /psychologists/profile.
import { detailBody, detailErrors, detailValues, readRows } from '@/components/admin/therapists/profileDetails';
import { CARD_INTRO_MAX, fileNameOf } from '@/components/admin/therapists/profileForm';

export const LIVE = ['profile_videos', 'profile_media'];
const PLAIN = ['first_name', 'last_name', 'designation', 'experience_years', 'card_intro', 'description'];

export const FIELD_LABELS = {
  first_name: 'First name', last_name: 'Last name', designation: 'Job title', experience_years: 'Experience (years)',
  cover_image_url: 'Photo', voice_intro_url: 'Voice intro', intro_video_url: 'Intro video', intro_video_thumb: 'Intro video picture',
  card_intro: 'Short intro', description: 'About', languages: 'Languages', concerns: 'Concerns', card_tags: 'Tags under the name',
  therapy_kinds: 'Kinds of therapy', therapy_methods: 'Therapy methods', approaches: 'Approaches', registration_number: 'Registration number',
  ug_college: 'Graduation', pg_college: 'Post-graduation', mphil_college: 'M.Phil', phd_college: 'Doctorate',
  ...Object.fromEntries([1, 2, 3].flatMap((n) => [[`faq_question_${n}`, `Question ${n}`], [`faq_answer_${n}`, `Answer ${n}`]])),
  profile_videos: 'Videos', profile_media: 'Writing and media',
};
export const labelOf = (field) => FIELD_LABELS[field] || field;

const text = (v) => String(v ?? '').trim();
const pick = (row, test) => Object.fromEntries(Object.entries(row || {}).filter(([name]) => test(name)));

export const liveValues = (profile) => detailValues(pick(profile, (name) => LIVE.includes(name)));

/** The form goes on from what waits for approval, so a second save doesn't start from the old profile. */
export function reviewedValues(profile, changes = []) {
  const waiting = Object.fromEntries(changes.filter((c) => c.status === 'open').map((c) => [c.field, c.new_value]));
  const row = { ...pick(profile, (name) => name in FIELD_LABELS && !LIVE.includes(name)), ...waiting };
  const voice = text(row.voice_intro_url);
  const plain = Object.fromEntries(PLAIN.map((name) => [name, text(row[name])]));
  return { ...detailValues(row), ...plain, plain, voice_saved: voice, voice_intro: voice ? { url: voice, name: fileNameOf(voice) } : null };
}

export function reviewedErrors(v) {
  return {
    first_name: text(v.first_name) ? null : 'Enter a first name.',
    designation: text(v.designation) ? null : 'Enter a job title.',
    experience_years: /^\d{0,2}$/.test(text(v.experience_years)) ? null : 'Enter a whole number of years.',
    card_intro: text(v.card_intro).length > CARD_INTRO_MAX ? `Keep it to ${CARD_INTRO_MAX} characters.` : null,
    ...detailErrors(v),
  };
}

/** Only what was changed. */
export function reviewedBody(v) {
  const body = detailBody(v);
  PLAIN.forEach((name) => { if (text(v[name]) !== v.plain[name]) body[name] = text(v[name]); });
  const voice = v.voice_intro?.url || '';
  if (voice !== v.voice_saved) body.voice_intro_url = voice;
  return body;
}

/** koott-b's 400 INVALID_THERAPIST_FIELD { field } shows next to its field. */
export function withField(error) {
  const field = error?.code === 'INVALID_THERAPIST_FIELD' && error?.body?.field;
  if (field && field in FIELD_LABELS) error.errors = { [field === 'voice_intro_url' ? 'voice_intro' : field]: error.message };
  return error;
}

const KIND_OF = { concerns: 'expertise', therapy_methods: 'method' };
/** A field's value for reading: { image } | { audio } | { link } | { lines }; null when it is empty. */
export function shownValue(field, value, tags) {
  if (Array.isArray(value)) {
    const names = value.map((v) => tags?.[KIND_OF[field]]?.find((o) => o.value === v)?.label || v);
    return names.length ? { lines: [names.join(', ')] } : null;
  }
  const v = text(value);
  if (!v) return null;
  if (['cover_image_url', 'intro_video_thumb'].includes(field)) return { image: v };
  if (field === 'voice_intro_url') return { audio: v };
  if (field === 'intro_video_url') return { link: v };
  if (field === 'approaches') return { lines: readRows(field, v).map((r) => [r.title, r.note].filter(Boolean).join(': ')) };
  return { lines: v.split('\n') };
}
