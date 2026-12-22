/**
 * One key per finished form: sent as `request_key` with every try of that form, so
 * koott-b makes nothing twice (New booking, story 12.1; the public assessments, story 5.1).
 * A UUID, or 32 hex digits where the browser has no randomUUID.
 */
export function newRequestKey() {
  const c = globalThis.crypto;
  if (typeof c?.randomUUID === 'function') return c.randomUUID();
  const bytes = new Uint8Array(16);
  c.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
