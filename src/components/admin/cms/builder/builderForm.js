/**
 * The page builders' shared form rules (story 16.3c), moved verbatim from
 * BetterParentingPageBuilder.jsx and AssessmentsPageBuilder.jsx: the info card
 * link pair, the slug, the list edits and the save check. What a save sends is
 * the form as it stands (key order included), so these keep the old code's
 * exact steps.
 */

/** Each info card carries its link twice (ctaLink and link), as the public page reads either. */
export const normalizeInfoCards = (cards = []) => {
  if (!Array.isArray(cards)) return [];
  return cards.map((card) => {
    const linkValue = card?.ctaLink || card?.link || '';
    return {
      ...card,
      ctaLink: linkValue,
      link: linkValue,
    };
  });
};

export const slugify = (val) => (val || '')
  .toString()
  .toLowerCase()
  .trim()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/(^-|-$)/g, '');

/** The form with `value` at `field` (a new field goes last, as a spread does). */
export const setField = (form, field, value) => ({ ...form, [field]: value });

/** The form with `item` added to the end of the list `field`. */
export const addItem = (form, field, item) => ({ ...form, [field]: [...form[field], item] });

/** The form with one key of one row changed (a new key goes last in that row). */
export const updateItem = (form, field, index, itemField, value) => ({
  ...form,
  [field]: form[field].map((item, i) => (i === index ? { ...item, [itemField]: value } : item)),
});

/** The form with row `index` of `field` gone. */
export const removeItem = (form, field, index) => ({ ...form, [field]: form[field].filter((_, i) => i !== index) });

/**
 * The save check and body. Returns { error } (nothing is sent) or { data, slug }:
 * data is the form with its info cards normalized; on edit the slug stays out,
 * on a new page it goes slugified (slug is that value, for the form to show).
 */
export function savePayload(formData, { isEdit }) {
  const normalizedSlug = slugify(formData.slug || '');
  const heroTitle = (formData.hero_title || '').trim();
  if (!heroTitle) return { error: 'Please fill Hero Title before saving.' };
  if (!isEdit && !normalizedSlug) return { error: 'Please fill Slug before saving.' };
  const data = { ...formData, info_cards: normalizeInfoCards(formData.info_cards) };
  if (isEdit) {
    delete data.slug;
    return { data, slug: formData.slug };
  }
  data.slug = normalizedSlug;
  return { data, slug: normalizedSlug };
}

/** The four robots values, in the old order (each builder words them its own way). */
export const ROBOTS = ['index,follow', 'noindex,follow', 'index,nofollow', 'noindex,nofollow'];

/** The Status choices. */
export const STATUSES = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
];

/** Positions 0–4, for the video carousel. */
export const POSITIONS = [0, 1, 2, 3, 4];

/** The info card icon and colour choices. */
export const CARD_ICONS = [
  { value: '', label: 'None' },
  { value: 'speech-bubble', label: 'Speech bubble' },
  { value: 'pill', label: 'Pill' },
  { value: 'combination', label: 'Combination' },
];
export const CARD_COLORS = [
  { value: '', label: 'Default' },
  { value: 'purple', label: 'Purple' },
  { value: 'green', label: 'Green' },
  { value: 'blue', label: 'Blue' },
];

/** The most FAQs a page shows. */
export const MAX_FAQS = 8;
