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
 * A landing path that stands for another live URL (story 6.3): a URL that moves
 * by one 308 to the key is held to the value's live entry (its title,
 * description, h1 and structured data), while its canonical must still be the
 * key, the page's own. Empty since story D6.1 (decision U1): the events list is
 * served at live's own /event-list again (/events and /workshops 308 to it), so
 * no landing path stands in for a live URL.
 */
export const LANDING_ALIASES = {};

/**
 * URLs that cannot pass in this story, with the story that owns the fix. The
 * check reports them as EXCEPTION and does not fail on them; one that starts
 * passing is reported so it can be removed.
 */
export const EXCEPTIONS = {};
