// What the SEO check accepts besides an exact match with live (story 15.1).
// Keep both lists short; every entry says why and who removes it.

/**
 * EX-8 title fixes: a local title that differs from live on purpose. Keyed by
 * the URL whose page carries the title; `title` is the exact title accepted.
 */
export const ALLOWED_TITLES = {
  // koott.in sends /plans-pricing on (301) to a Wix plans widget titled just
  // "Koott", with no description. Here it is the pricing page itself.
  '/plans-pricing': { title: 'Plans & Pricing | Koott', reason: 'EX-8: "{Page} | Koott"; live is the bare "Koott"' },
};

/**
 * URLs that cannot pass in this story, with the story that owns the fix. The
 * check reports them as EXCEPTION and does not fail on them; one that starts
 * passing is reported so it can be removed.
 */
export const EXCEPTIONS = {};
