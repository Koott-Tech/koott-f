// Documents (admin redesign Phase 5): licences, ID, contracts and
// agreements per person, with expiry dates.
//
// GET /api/documents → { documents, kinds }: not paged (the newest 1,000 by
// expiry). HR and Admin get everyone's (and may pass ?person=<type:id>);
// everyone else gets only their own, whatever they send. ?expiry=expired |
// soon | ok | none | attention narrows it on the server. Those two go to the
// server, so the CSV matches; kind and the search run in the browser.
//
// URL keys:
//   filters  q, expiry, kind (comma list), person (<type:id>, HR / Admin only)
//   drawer   document=<id>; open=<id> becomes document=
import { clearCachedLoad } from '@/components/admin/kit/useCachedLoad';
import { documentsApi } from '@/lib/api/staff';

/** The drawer's URL key: ?document=<id>. */
export const DOCUMENT_DRAWER_KEY = 'document';
/** Saved views page key (HR and Admin; staff can't reach /admin/views). */
export const DOCUMENTS_VIEWS_PAGE = 'documents';
/** The list endpoint (lib/api/staff's staffFetch base), for CSV. */
export const DOCUMENTS_ENDPOINT = '/documents';

export const KINDS = [
  { value: 'licence', label: 'Licence' },
  { value: 'id_proof', label: 'ID' },
  { value: 'contract', label: 'Contract' },
  { value: 'agreement', label: 'Agreement' },
  { value: 'certificate', label: 'Certificate' },
  { value: 'other', label: 'Other' },
];
export const kindLabel = (v) => KINDS.find((k) => k.value === v)?.label || 'Other';

export const EXPIRY = {
  expired: { label: 'Expired', color: 'rose' },
  soon: { label: 'Expires soon', color: 'yellow' },
  ok: { label: 'Valid', color: 'lime' },
  none: { label: 'No expiry', color: 'neutral' },
};
export const expiryOf = (key) => EXPIRY[key] || EXPIRY.none;

export const EXPIRY_FILTER = [
  { value: 'attention', label: 'Needs attention' },
  { value: 'expired', label: 'Expired' },
  { value: 'soon', label: 'Expiring in 30 days' },
  { value: 'ok', label: 'Valid' },
  { value: 'none', label: 'No expiry' },
];

/** The useUrlFilters schema. */
export const DOCUMENTS_SCHEMA = {
  q: { type: 'text' },
  expiry: { type: 'single', values: EXPIRY_FILTER.map((o) => o.value) },
  kind: { type: 'multi', values: KINDS.map((k) => k.value) },
  person: { type: 'single' },
};

/** The /staff self-service page's schema: no person filter. */
export const MY_DOCUMENTS_SCHEMA = { q: DOCUMENTS_SCHEMA.q, expiry: DOCUMENTS_SCHEMA.expiry, kind: DOCUMENTS_SCHEMA.kind };

/** May this person see and manage everyone's documents? (The server's own rule.) */
export const canManageDocuments = (user) => ['hr', 'admin', 'superadmin'].includes(user?.role);

/** The signed-in person's key, as documents name people: user:<id> or psychologist:<id>. */
export const meKeyOf = (user) => (user?.id ? `${user.role === 'psychologist' ? 'psychologist' : 'user'}:${user.id}` : '');

/**
 * The query GET /documents gets: expiry always; person for HR / Admin.
 * mine (the /staff self-service page) pins person to yourself.
 */
export function serverQuery(params = {}, { manage = false, mine = false, meKey = '' } = {}) {
  const out = {};
  if (params.expiry) out.expiry = String(params.expiry);
  if (manage && mine && meKey) out.person = meKey;
  else if (manage && !mine && params.person) out.person = String(params.person);
  return out;
}

export const queryString = (query) => new URLSearchParams(query).toString();

/** The list endpoint with the server's filters, for exportUrl. */
export function exportUrlFor(query) {
  const qs = queryString(query);
  return `${DOCUMENTS_ENDPOINT}${qs ? `?${qs}` : ''}`;
}

const list = (v) => (Array.isArray(v) ? v : v ? String(v).split(',') : []);

/** The browser half of the filters: kind and the search (title, person, file name). The server's order is kept. */
export function filterDocuments(docs, params = {}) {
  const q = String(params.q ?? '').trim().toLowerCase();
  const kinds = list(params.kind);
  return (docs || []).filter((d) => {
    if (kinds.length && !kinds.includes(d.kind)) return false;
    if (q && !`${d.title || ''} ${d.personName || ''} ${d.file_name || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

/** FilterPanel config; Person only for HR / Admin on the shared page. */
export function documentsFilterConfig({ people = [], showPerson = false } = {}) {
  return [
    { key: 'expiry', label: 'Expiry', type: 'select', options: EXPIRY_FILTER, placeholder: 'All' },
    { key: 'kind', label: 'Kind', type: 'checkboxes', options: KINDS },
    showPerson
      ? { key: 'person', label: 'Person', type: 'select', placeholder: 'Everyone', options: (people || []).map((p) => ({ value: p.key, label: p.name })) }
      : null,
  ].filter(Boolean);
}

export const findDocument = (docs, id) => (id ? (docs || []).find((d) => String(d.id) === String(id)) || null : null);

/** May they change this document? HR / Admin any; anyone else only one they uploaded (the server's rule). */
export const canEditDocument = (d, user, manage) => Boolean(d) && (manage || (Boolean(user?.id) && String(d.uploaded_by) === String(user.id)));

/** Expired / soon (within 30 days) / ok / none for a 'YYYY-MM-DD', as the server works it out (IST). */
export function expiryState(expiresOn, now = Date.now()) {
  if (!expiresOn) return 'none';
  const today = new Date(now + 330 * 60000).toISOString().slice(0, 10);
  const soon = new Date(now + 330 * 60000 + 30 * 864e5).toISOString().slice(0, 10);
  if (expiresOn < today) return 'expired';
  return expiresOn <= soon ? 'soon' : 'ok';
}

export const formatDay = (ymd) => {
  if (!ymd) return '';
  const d = new Date(String(ymd).length === 10 ? `${ymd}T00:00:00` : ymd);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

/* ------------------------------------------------------------------ forms */

export const ACCEPT = '.pdf,.doc,.docx,image/png,image/jpeg,image/webp';
export const FILE_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/png',
  'image/jpeg',
  'image/webp',
];
export const MAX_FILE_BYTES = 15 * 1024 * 1024;

/** A picked file's problem, or null (the server's own limits). */
export function fileError(file) {
  if (!file) return null;
  if (file.type && !FILE_TYPES.includes(file.type)) return 'PDF, Word or image files only.';
  if (file.size > MAX_FILE_BYTES) return 'Files can be up to 15 MB.';
  return null;
}

export const NEW_DOCUMENT = Object.freeze({ person: '', title: '', kind: 'licence', expires_on: '', file: null });

export const validateDocument = (v) => ({
  title: String(v.title || '').trim() ? null : 'Give the document a name.',
  file: fileError(v.file),
});

/** POST /documents fields (multipart; the file goes alongside). person only for HR / Admin, yourself by default. */
export function createFields(v, { manage = false, meKey = '' } = {}) {
  return {
    title: String(v.title || '').trim(),
    kind: v.kind || 'other',
    expires_on: v.expires_on || '',
    person: manage ? v.person || meKey || undefined : undefined,
  };
}

export const editValues = (d) => ({ title: d?.title || '', kind: d?.kind || 'other', expires_on: d?.expires_on || '' });

/** PATCH /documents/:id body; an empty expiry clears it. */
export const editBody = (v) => ({ title: String(v.title || '').trim(), kind: v.kind || 'other', expires_on: v.expires_on || null });

/** A document after an edit, as the list shows it (the answer has no personName or expiry). */
export function withEdit(d, saved, now = Date.now()) {
  const next = { ...d, ...(saved || {}) };
  return { ...next, personName: d.personName, expiry: expiryState(next.expires_on, now) };
}

/* ------------------------------------------------------------------- data */

/** useCachedLoad name; the key is the server query (cached 30 s). */
export const DOCUMENTS_CACHE = 'documents';

/** GET /documents with the server's filters → { documents }. */
export async function fetchDocuments(query) {
  const d = await documentsApi.list(query);
  return { documents: d?.documents || [] };
}

/** Forget every cached documents answer (after an add, edit or remove). */
export const clearDocumentsCache = () => clearCachedLoad(DOCUMENTS_CACHE);
