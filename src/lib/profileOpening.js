/**
 * Opening a therapist's profile from their card (29 Dec 2026): one movement.
 *
 * On the tap a sheet slides in over the list, already carrying what the card
 * knows (photo, name, role, experience, price, languages, next free time), with
 * placeholders for the rest. The page itself changes underneath, out of sight,
 * as the sheet comes to rest: its render can then never drop a frame of the slide,
 * and the list never flashes away beside the sheet. When the profile is there
 * the sheet dissolves into it, everything in the same place.
 *
 * It replaces three view transitions that queued one after the other (skeleton
 * cross-fade with a photo flight, page slide, skeleton dissolve), each of which
 * froze the screen for a snapshot. No view transition runs for this move at all
 * (app/template.js stands aside while it is open). The route has no loading.js on
 * purpose: with one, React shows its skeleton for at least 300 ms even when the
 * page is already prefetched.
 *
 * This is only the state; features/profile/ProfileOpening draws it from the root
 * layout, so it outlives the list that opened it.
 */

/** The sheet never outstays this, whatever happens to the page behind it. */
export const GIVE_UP_MS = 20000;

/** null, or { id, href, preview, content, from, phase: 'in' | 'out' | 'close', leaving } */
let current = null;
const listeners = new Set();

const set = (next) => {
  current = next;
  listeners.forEach((l) => l());
};

export const subscribeOpening = (l) => { listeners.add(l); return () => listeners.delete(l); };
export const getOpening = () => current;
export const noOpening = () => null;

/** What the card knew about therapist `id`, while their profile opens over it; else null. */
export const openingPreview = (id) => (current && id != null && current.preview?.id === id ? current.preview : null);

let count = 0;

/**
 * Start opening `href`. `content` is the element the sheet carries (the card
 * passes the profile's skeleton, so the root layout does not load it for every
 * page); `preview` is what the card knows.
 */
export function startOpening({ href, preview, content }) {
  count += 1;
  set({ id: count, href, preview, content, from: window.location.pathname, phase: 'in', leaving: false });
}

/** Change the opening `id`, unless another one has taken its place. */
export function updateOpening(id, patch) {
  if (current?.id === id) set({ ...current, ...patch });
}

export function endOpening(id) {
  if (current && (id === undefined || current.id === id)) set(null);
}
