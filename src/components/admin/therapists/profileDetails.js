// The rest of the public profile in Edit profile (HR and Admin): the photo, the media, the texts and
// the lists. What the fields show, what is wrong with them, and what goes to PUT
// /admin/psychologists/:id. koott-b checks the same (its utils/therapistProfileInput.js).
//
// A field shows only when the stored row has its column, and only what was changed is sent.

const text = (v) => String(v ?? '').trim();
const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim()) : []);

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export const IMAGE_TYPE_MESSAGE = 'Upload a JPEG, PNG, WebP or GIF image.';
export const LINK_MESSAGE = 'Enter a link that starts with https://.';
export const TITLE_MESSAGE = 'Enter a title for each one.';
export const MODES_MESSAGE = 'Choose at least one.';
export const TAGS_MAX = 3;
export const TAGS_MESSAGE = 'Enter up to 3 card tags.';

export const MODE_OPTIONS = [
  { value: 'online', label: 'Video call' },
  { value: 'audio', label: 'Audio call' },
  { value: 'chat', label: 'Chat' },
  { value: 'offline', label: 'In person' },
];
export const KIND_OPTIONS = [
  { value: 'individual', label: 'Individual' },
  { value: 'couple', label: 'Couple' },
  { value: 'sexual', label: 'Sexual' },
  { value: 'child', label: 'Child' },
];
// koott-b utils/qualifications.js
export const ROLE_OPTIONS = ['Consultant Psychologist', 'Clinical Psychologist', 'Psychiatrist', 'Couples Therapist', 'Child Psychologist', 'Counsellor', 'Psychologist'].map((value) => ({ value, label: value }));
export const DEGREE_OPTIONS = ['M.Phil', 'PhD', 'MBBS', 'MD', 'DPM', 'DNB'].map((value) => ({ value, label: value }));
export const MEDIA_TYPES = [
  { value: 'article', label: 'Article' },
  { value: 'video', label: 'Video' },
  { value: 'podcast', label: 'Podcast' },
];

const LINKS = ['cover_image_url', 'intro_video_url', 'intro_video_thumb', 'office_maps_url'];
const TEXTS = [
  'registration_number', 'ug_college', 'pg_college', 'mphil_college', 'phd_college', 'office_address', 'seo_title', 'seo_description',
  ...[1, 2, 3].flatMap((n) => [`faq_question_${n}`, `faq_answer_${n}`]),
];
const LISTS = ['languages', 'therapy_methods', 'concerns', 'therapy_kinds', 'session_modes'];

/* The stored lines (koott-b utils/profileLists.js): one item a line, its parts between "|". */
const ROWS = {
  approaches: ['title', 'note'],
  profile_videos: ['title', 'thumb', 'url'],
  profile_media: ['type', 'title', 'meta', 'url', 'thumb'],
};
const isType = (v) => MEDIA_TYPES.some((t) => t.value === String(v || '').toLowerCase());

export function readRows(name, stored) {
  return text(stored).split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((line, i) => {
    let parts = line.split('|').map((p) => p.trim());
    if (name === 'profile_media') parts = isType(parts[0]) ? [parts[0].toLowerCase(), ...parts.slice(1)] : ['article', ...parts];
    return { key: `s${i}`, ...Object.fromEntries(ROWS[name].map((part, n) => [part, parts[n] || ''])) };
  });
}

/** A row with nothing typed into it is no row. */
const isEmptyRow = (name, row) => ROWS[name].every((part) => part === 'type' || !text(row[part]));
const rowsOf = (name, rows) => (rows || []).filter((row) => !isEmptyRow(name, row));
// "|" parts a line, so one that is typed becomes "/".
const part = (v) => text(v).replace(/\s*\n\s*/g, ' ').replace(/\|/g, '/');
export const writeRows = (name, rows) => rowsOf(name, rows)
  .map((row) => ROWS[name].map((p) => part(row[p])).join(' | ').replace(/[\s|]+$/, ''))
  .join('\n');

export const newRow = (name, rows) => ({
  key: `n${1 + Math.max(0, ...rows.map((r) => Number(r.key.slice(1)) || 0))}`,
  ...Object.fromEntries(ROWS[name].map((p) => [p, p === 'type' ? 'article' : ''])),
});

const tagsOf = (v) => text(v).split(',').map((t) => t.trim()).filter(Boolean);

/** The stored fields as koott-b takes them, from the form's values. */
function bodyOf(v) {
  const body = {};
  for (const name of v.details.names) {
    if (ROWS[name]) body[name] = writeRows(name, v[name]);
    else if (LISTS.includes(name)) body[name] = list(v[name]);
    else if (name === 'card_tags') body[name] = tagsOf(v.card_tags);
    else if (name === 'qualifications') body[name] = { roles: list(v.roles), degrees: list(v.degrees) };
    else body[name] = text(v[name]);
  }
  return body;
}

/** The form's values. `raw`: the therapist's stored row; null or without a column: no such field. */
export function detailValues(raw) {
  const names = [...LINKS, ...TEXTS, ...LISTS, ...Object.keys(ROWS), 'card_tags', 'qualifications'].filter((name) => raw && name in raw);
  const values = { details: { names } };
  for (const name of names) {
    if (ROWS[name]) values[name] = readRows(name, raw[name]);
    else if (LISTS.includes(name)) values[name] = list(raw[name]);
    else if (name === 'card_tags') values[name] = list(raw[name]).join(', ');
    else if (name === 'qualifications') Object.assign(values, { roles: list(raw[name]?.roles), degrees: list(raw[name]?.degrees) });
    else values[name] = text(raw[name]);
  }
  // No way to meet stored: koott-b and the site take it as online.
  if (values.session_modes && !values.session_modes.length) values.session_modes = ['online'];
  values.details.saved = bodyOf(values);
  return values;
}

/** https://…, or a path on the site (an upload, a first photo). Empty is fine. */
export function isLink(value) {
  const v = text(value);
  if (!v || /^\/(?!\/)[^\s\\|]*$/.test(v)) return true;
  if (/[\s\\|]/.test(v)) return false;
  try {
    const url = new URL(v);
    return url.protocol === 'https:' && Boolean(url.hostname);
  } catch {
    return false;
  }
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function detailErrors(v) {
  const errors = {};
  if (!v.details) return errors;
  const body = bodyOf(v);
  const changed = (name) => v.details.names.includes(name) && !same(body[name], v.details.saved[name]);
  LINKS.filter(changed).forEach((name) => { errors[name] = isLink(v[name]) ? null : LINK_MESSAGE; });
  Object.keys(ROWS).filter(changed).forEach((name) => {
    const rows = rowsOf(name, v[name]);
    if (rows.some((row) => !text(row.title))) errors[name] = TITLE_MESSAGE;
    else if (rows.some((row) => !isLink(row.url) || !isLink(row.thumb))) errors[name] = LINK_MESSAGE;
  });
  if (changed('session_modes') && !body.session_modes.length) errors.session_modes = MODES_MESSAGE;
  if (changed('card_tags') && body.card_tags.length > TAGS_MAX) errors.card_tags = TAGS_MESSAGE;
  return errors;
}

/** The changed fields, and those of an earlier, refused save (`tried`). */
export function detailBody(v, tried = {}) {
  if (!v.details) return {};
  return Object.fromEntries(Object.entries(bodyOf(v)).filter(([name, value]) => name in tried || !same(value, v.details.saved[name])));
}

/** The form's field for a field koott-b refused, or null. */
export const detailFieldOf = (v, name) => (v.details?.names.includes(name) ? (name === 'qualifications' ? 'roles' : name) : null);
