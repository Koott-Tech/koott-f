/** A dynamic segment as the visitor typed it, decoded once ("psychiatrist-%E2%80%94-part-time" → "psychiatrist-—-part-time"). */
export function decodeSlug(slug) {
  const s = String(slug ?? '');
  try { return decodeURIComponent(s); } catch { return s; }
}
