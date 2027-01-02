// Concerns (tag_options kind 'expertise') and the sub-concerns under each, the words the site's search finds
// it by (koott-b 0099). GET /admin/tags → { tags: { expertise: [{ value, label, sortOrder, isActive, keywords }] } },
// POST /admin/tags saves one. `value` is what therapists carry, so it never changes after the first save.
import { clearCachedLoad } from '@/components/admin/kit/useCachedLoad';
import { adminApi } from '@/lib/api/staff';

export const CONCERNS_CACHE = ['admin-concerns', 'all'];
export const clearConcernsCache = () => clearCachedLoad(CONCERNS_CACHE[0]);
export const LABEL_MAX = 60;

export async function fetchConcerns() {
  const res = await adminApi.getTagOptions();
  return { concerns: res?.data?.tags?.expertise || [] };
}

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const slugOf = (label) => label.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** The typed lines as sub-concerns: trimmed, each once. A comma separates too. */
export const wordsOf = (text) => String(text || '').split(/[\n,]/).map((w) => w.trim().replace(/\s+/g, ' ')).filter(Boolean)
  .filter((w, i, all) => all.findIndex((x) => same(x, w)) === i);

export const valuesOf = (concern) => ({
  label: concern?.label || '', keywords: (concern?.keywords || []).join('\n'), isActive: concern ? concern.isActive : true,
});

export function errorsOf(v, concern, concerns) {
  const label = v.label.trim();
  let wrong = null;
  if (!label) wrong = 'Enter a name.';
  else if (concerns.some((c) => c.value !== concern?.value && same(c.label, label))) wrong = 'This concern is already on the list.';
  else if (!concern && !slugOf(label)) wrong = 'Use English letters or numbers.';
  const long = wordsOf(v.keywords).find((w) => w.length > LABEL_MAX);
  return { label: wrong, keywords: long ? `Keep each one to ${LABEL_MAX} characters: “${long.slice(0, 30)}…”` : null };
}

/** The body of POST /admin/tags. A new concern comes last. */
export function bodyOf(v, concern, concerns) {
  let value = concern?.value;
  if (!value) {
    const base = slugOf(v.label);
    value = base;
    for (let n = 2; concerns.some((c) => c.value === value); n += 1) value = `${base}-${n}`; // never over another one
  }
  return {
    kind: 'expertise', value, label: v.label.trim(), isActive: Boolean(v.isActive), keywords: wordsOf(v.keywords),
    sortOrder: concern ? concern.sortOrder : Math.max(0, ...concerns.map((c) => c.sortOrder || 0)) + 10,
  };
}
