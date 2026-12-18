/**
 * The careers editor's form values and what it sends (story 16.3a). Moved
 * as they were from the two old full-page editors (app/admin/careers/new and
 * [id]/edit), so a save sends the same body: e2e/careers-editor-calls.spec.mjs
 * holds it field by field.
 */

/** A new job's form. */
export const EMPTY_CAREER = {
  title: '',
  slug: '',
  short_description: '',
  description: '',
  responsibilities: '',
  requirements: '',
  benefits: '',
  location: '',
  employment_type: 'Full-time',
  department: '',
  experience_level: '',
  min_experience_years: '',
  max_experience_years: '',
  application_email: '',
  application_url: '',
  is_remote: false,
  is_featured: false,
  status: 'draft',
  seo_title: '',
  seo_description: '',
};

export const EMPLOYMENT_TYPES = [
  { value: 'Full-time', label: 'Full-time' },
  { value: 'Part-time', label: 'Part-time' },
  { value: 'Contract', label: 'Contract' },
  { value: 'Internship', label: 'Internship' },
  { value: 'Freelance', label: 'Freelance' },
];

export const EXPERIENCE_LEVELS = [
  { value: '', label: 'Not specified' },
  { value: 'Entry', label: 'Entry Level' },
  { value: 'Junior', label: 'Junior' },
  { value: 'Mid', label: 'Mid Level' },
  { value: 'Senior', label: 'Senior' },
  { value: 'Lead', label: 'Lead' },
];

export const STATUSES = [
  { value: 'draft', label: 'Draft' },
  { value: 'open', label: 'Open (visible on site)' },
  { value: 'closed', label: 'Closed' },
  { value: 'archived', label: 'Archived' },
];

/** The three lists kept as one point per line: [field, singular word]. */
export const POINT_LISTS = [
  ['responsibilities', 'Responsibilities', 'Responsibility'],
  ['requirements', 'Requirements', 'Requirement'],
  ['benefits', 'Benefits', 'Benefit'],
];

/** The edit screen's form for a loaded job (GET /careers/admin/:id's data). */
export function careerFormValues(d) {
  return {
    title: d.title || '',
    slug: d.slug || '',
    short_description: d.short_description || '',
    description: d.description || '',
    responsibilities: d.responsibilities || '',
    requirements: d.requirements || '',
    benefits: d.benefits || '',
    location: d.location || '',
    employment_type: d.employment_type || 'Full-time',
    department: d.department || '',
    experience_level: d.experience_level || '',
    min_experience_years: d.min_experience_years ?? '',
    max_experience_years: d.max_experience_years ?? '',
    application_email: d.application_email || '',
    application_url: d.application_url || '',
    is_remote: d.is_remote || false,
    is_featured: d.is_featured || false,
    status: d.status || 'draft',
    seo_title: d.seo_title || '',
    seo_description: d.seo_description || '',
  };
}

/**
 * The body a save sends. A new job turns a filled experience into a number
 * and sends an empty one as ''; an edit sends an empty one as null.
 */
export function careerPayload(form, { isNew }) {
  const payload = { ...form };
  for (const key of ['min_experience_years', 'max_experience_years']) {
    if (isNew) {
      if (payload[key]) payload[key] = Number(payload[key]);
    } else {
      payload[key] = payload[key] !== '' ? Number(payload[key]) : null;
    }
  }
  return payload;
}

/** A list's points, one per line; always at least one box. */
export function pointsOf(text) {
  const raw = (text || '').split('\n');
  return raw.length ? raw : [''];
}

/** The list after point `index` is typed: empty points drop out, except the last one. */
export function changePoint(text, index, value) {
  const items = pointsOf(text);
  items[index] = value;
  return items.filter((item, i) => item.trim() !== '' || i === items.length - 1).join('\n');
}

/** The list with an empty point added at the end. */
export function addPoint(text) {
  return [...pointsOf(text), ''].join('\n');
}
