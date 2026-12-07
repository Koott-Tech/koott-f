// A psychiatrist's consultation pricing, as the old PsychiatryPricingModal:
// 15-min and 30-min consultations (no couple sessions), each followed by a
// 10-min break, plus packages of 15-min consultations. Saving writes these
// as the doctor's packages and switches off any old therapy packages.

export const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
export const roundTo50 = (n) => Math.round(n / 50) * 50;

/** Starting packages when none exist yet: 3 and 6 consults at 5 % / 10 % off. */
export const suggestBundles = (price15) =>
  price15 > 0
    ? [
        { sessions: 3, price: roundTo50(price15 * 3 * 0.95) },
        { sessions: 6, price: roundTo50(price15 * 6 * 0.9) },
      ]
    : [];

/** GET psychiatry-pricing answer → { meta, values } for the form. */
export function readPricing(res) {
  const d = res?.data ?? res;
  return {
    meta: d || null,
    values: {
      price15: d?.price15 ?? '',
      price30: d?.price30 ?? '',
      bundles: d?.configured ? d.bundles || [] : suggestBundles(Number(d?.price15) || 0),
    },
  };
}

/** One more package: the next unused size, at 10 % off. */
export function nextBundle(values) {
  const used = new Set((values.bundles || []).map((b) => Number(b.sessions)));
  const sessions = [3, 6, 9, 12, 4, 5, 8, 10].find((n) => !used.has(n)) || 2;
  return { sessions, price: roundTo50((Number(values.price15) || 0) * sessions * 0.9) || '' };
}

/** "₹950 each · saves ₹300" under a package. */
export function bundleNote(values, bundle) {
  const full = (Number(values.price15) || 0) * (Number(bundle.sessions) || 0);
  const per = Number(bundle.sessions) > 0 ? Math.round((Number(bundle.price) || 0) / Number(bundle.sessions)) : 0;
  return `${inr(per)} each${full > Number(bundle.price) ? ` · saves ${inr(full - Number(bundle.price))}` : ''}`;
}

/** The PUT body. */
export const pricingBody = (v) => ({
  price15: Number(v.price15),
  price30: Number(v.price30),
  bundles: (v.bundles || []).map((b) => ({ sessions: Number(b.sessions), price: Number(b.price) })),
});
