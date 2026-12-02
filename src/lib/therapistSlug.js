/** "Irene Mariam" -> "irene-mariam" — the slug /service-page and /book match on. */
export const therapistSlug = (t) => `${t.first_name || ''}-${t.last_name || ''}`
  .toLowerCase().trim()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '');
