import { EVENT_BASE } from '@/lib/wixPaths';
import { mergeWorkshopEventCms } from '@/data/workshopEventPageCms';
import { eventState } from '@/lib/events/state';
import { toEventView } from '@/lib/events/view';

/**
 * The event page editor's data (story 16.3d): what the new-page form fills in
 * from the title, the body POST /event-pages/admin gets, how a loaded page
 * becomes the editor's form, and the body PUT /event-pages/admin/:id gets.
 * Moved as it was from the old app pages (app/admin/events-cms/create and
 * [id]/edit), so a save sends what it sent before.
 */

export const STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
];

export const METHOD_OPTIONS = [
  { value: 'Online', label: 'Online' },
  { value: 'Offline', label: 'Offline' },
  { value: 'Hybrid', label: 'Hybrid' },
];

export const EVENT_MODE_OPTIONS = [
  { value: 'online', label: 'Online' },
  { value: 'offline', label: 'Offline' },
  { value: 'hybrid', label: 'Hybrid' },
];

/* ---- a new page ---------------------------------------------------------- */

export const slugify = (s) =>
  String(s || '')
    .toLowerCase()
    .trim()
    .replace(/['"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** The SEO title the title fills in until it is typed over. */
export const seoTitleFor = (title) => (title ? `${title} | Events` : '');

/** The SEO description the title fills in until it is typed over. */
export const seoDescriptionFor = (title) =>
  title ? `Join ${title} on MyKoott. Workshop details, schedule, and registration.` : '';

/** The new-page form before anything is typed. */
export const EMPTY_NEW_PAGE = {
  eventTitle: '',
  slug: '',
  status: 'draft',
  seoTitle: '',
  seoDescription: '',
  slugEdited: false,
  seoTitleEdited: false,
  seoDescriptionEdited: false,
};

/** The form after the title changes: slug and SEO follow it until each is typed over. */
export function withTitle(form, nextTitle) {
  return {
    ...form,
    eventTitle: nextTitle,
    slug: form.slugEdited ? form.slug : slugify(nextTitle),
    seoTitle: form.seoTitleEdited ? form.seoTitle : seoTitleFor(nextTitle),
    seoDescription: form.seoDescriptionEdited ? form.seoDescription : seoDescriptionFor(nextTitle),
  };
}

/** The check before a create: the words to show, or null. */
export const createProblem = (form) => (form.slug.trim() ? null : 'Please enter an event title or slug.');

/** POST /event-pages/admin's body. */
export function createPayload(form) {
  return {
    slug: form.slug.trim().toLowerCase().replace(/\s+/g, '-'),
    status: form.status,
    seo_title: form.seoTitle,
    seo_description: form.seoDescription,
    canonical_url: `https://www.koott.in${EVENT_BASE}/${form.slug.trim().toLowerCase().replace(/\s+/g, '-')}`,
    cms_data: {},
  };
}

/* ---- an edit -------------------------------------------------------------- */

/** A loaded page (GET /event-pages/admin/:id's data) as the editor's form. */
export function editFormFrom(data) {
  return {
    status: data.status || 'draft',
    seoTitle: data.seo_title || '',
    seoDescription: data.seo_description || '',
    canonicalUrl: data.canonical_url || '',
    cms: mergeWorkshopEventCms(data.cms_data),
  };
}

/** PUT /event-pages/admin/:id's body. */
export function updatePayload(form) {
  return {
    status: form.status,
    seo_title: form.seoTitle,
    seo_description: form.seoDescription,
    canonical_url: form.canonicalUrl || null,
    cms_data: form.cms,
  };
}

/** The materials list without row i. */
export function withoutMaterial(cms, i) {
  const mats = [...(cms.materials || [])];
  mats.splice(i, 1);
  return { ...cms, materials: mats };
}

/** The materials list with an uploaded file added at the end. */
export const withMaterial = (cms, name, url) => ({ ...cms, materials: [...(cms.materials || []), { name, url }] });

/* ---- the preview ---------------------------------------------------------- */

/** The page being edited as the public event page draws it (display fields only). */
export const previewView = (row, cms) =>
  toEventView({ ...(row || {}), slug: row?.slug || 'preview', event: null, cms_data: cms }) || {};

/** EventDetail's props for the draft, registration off. */
export function previewProps(row, cms) {
  const view = previewView(row, cms);
  return { event: view, state: eventState(view), url: `https://www.koott.in${EVENT_BASE}/${row?.slug || ''}`, preview: true };
}
