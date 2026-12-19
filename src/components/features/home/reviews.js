/**
 * The reviews under "Why people trust Koott" (D11.6; Figma 10707:12397, the
 * review card 10707:12398). Figma draws two cards in a swipe row; the brief
 * asks for a few more in a looping marquee (ReviewMarquee).
 *
 * HOME_REVIEWS are written for the demo (copy review before production): first
 * name and initial, or "Client from <town>", short, in a Malayali setting, and
 * no clinical claims. The first two are Figma's own words. The curated reviews
 * the server sends (koott-b 3.13, lib/homeTherapists) come first.
 *
 * A review: { id, quote, name, concern?, sessions?, rating? } (rating 1–5, 5 by default).
 */

export const HOME_REVIEWS = [
  { id: 'h1', quote: 'Saying it in Malayalam made all the difference. I felt understood from the first session.', name: 'A.', concern: 'Anxiety', sessions: 6 }, // Figma 10707:12400
  { id: 'h2', quote: 'Booked at night and talked the same evening. Simple and private.', name: 'Client from Kochi', concern: 'Stress', sessions: 2 }, // Figma 10707:12409
  { id: 'h3', quote: 'Working in Dubai, I missed talking to someone who gets home. This felt like that.', name: 'Rahul K.', concern: 'Loneliness', sessions: 4 },
  { id: 'h4', quote: 'My therapist never rushed me. I could take my time, and that helped.', name: 'Client from Thrissur', concern: 'Low mood', sessions: 8 },
  { id: 'h5', quote: 'We were nervous about couple therapy. It felt fair to both of us.', name: 'Meera & Arun', concern: 'Relationship', sessions: 5 },
  { id: 'h6', quote: 'I could switch to English when the Malayalam words didn’t come. No one minded.', name: 'Sneha P.', concern: 'Overthinking', sessions: 3 },
  { id: 'h7', quote: 'Moving my session was easy, and nobody made me feel bad about it.', name: 'Client from Kozhikode', concern: 'Work stress', sessions: 4 },
  { id: 'h8', quote: 'Talking to someone outside the family gave me room to think.', name: 'Fathima S.', concern: 'Family', sessions: 6 },
];

const norm = (q) => String(q || '').toLowerCase().replace(/[“”"'’.,!?\s]+/g, ' ').trim();
const stars = (r) => {
  const n = Math.round(Number(r));
  return Number.isFinite(n) && n >= 1 && n <= 5 ? n : 5;
};

/** "Anxiety · 6 sessions": whatever the review has; '' when it has neither. */
export const reviewMeta = (r) => [
  r.concern || null,
  Number.isFinite(r.sessions) && r.sessions > 0 ? `${r.sessions} ${r.sessions === 1 ? 'session' : 'sessions'}` : null,
].filter(Boolean).join(' · ');

/**
 * The cards the marquee shows: the server's curated reviews (they carry
 * `initials` rather than `name`) first, then HOME_REVIEWS, with no quote twice
 * (ignoring case, quotes and punctuation). Each comes back as
 * { id, quote, name, meta, rating }.
 */
export function mergeReviews(server = [], own = HOME_REVIEWS) {
  const seen = new Set();
  const out = [];
  const add = (r, name) => {
    const quote = typeof r?.quote === 'string' ? r.quote.trim().replace(/^[“"]|[”"]$/g, '') : '';
    const key = norm(quote);
    if (!quote || seen.has(key)) return;
    seen.add(key);
    out.push({ id: String(r.id ?? key), quote, name: name || '', meta: reviewMeta(r), rating: stars(r.rating) });
  };
  (Array.isArray(server) ? server : []).forEach((r) => add(r, r?.initials || r?.name));
  (Array.isArray(own) ? own : []).forEach((r) => add(r, r.name));
  return out;
}
