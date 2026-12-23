// A client's own therapists (story 2.4), as koott-b 6e64fc2 answers them
// (utils/shownOnSite.js, utils/bookableTherapist.js, publicPsychologistsController ofClient,
// clientExtrasController getFollowUp): the fixture client has sessions with, or paid packages
// of, the hidden people (therapists.mjs HIDDEN_THERAPISTS) and Meera. Any other account
// gets the 404 of an unknown name.

import { CLIENT_USER } from './client.mjs';
import { HIDDEN_THERAPISTS, THERAPISTS, hiddenById, isOff, slugOf } from './therapists.mjs';
import { sessionUserOf } from '../session.mjs';

/** server.mjs: the request is taken and never answered. */
export const NEVER = -1;
const PRIVATE = { 'Cache-Control': 'private, no-store' };
const OWN = [...HIDDEN_THERAPISTS, THERAPISTS[0]];

const notFound = (ctx) => ctx.raw(404, { success: false, error: 'Psychologist not found' });
const isTheirClient = (ctx) => sessionUserOf(ctx).user?.id === CLIENT_USER.id;

/** Made-up names koott-b never answers, or answers with a 500 (as while its database is away). */
export const HANGS = 'koott-b-hangs';
export const FAILS = 'koott-b-fails';

/** The id wins, then the stored address, then the name; a name that fits two of them is nobody. */
export function byKey(rows, key) {
  const named = rows.filter((x) => slugOf(x) === key);
  return rows.find((x) => x.id === key) || rows.find((x) => x.slug === key) || (named.length === 1 ? named[0] : null);
}

/** GET /clients/therapists/:key (id, stored address or name slug) → { psychologist }, else the usual 404. */
export function ownTherapist(ctx) {
  const { user } = sessionUserOf(ctx);
  if (!user) return ctx.raw(401, { success: false, code: 'UNAUTHORIZED', message: 'Access token required' });
  const key = String(ctx.params.key).toLowerCase();
  if (key === HANGS) return ctx.raw(NEVER, null);
  if (key === FAILS) return ctx.raw(500, { success: false, error: 'Failed to fetch psychologist' });
  const t = isTheirClient(ctx) ? byKey(OWN, key) : null;
  if (!t) return notFound(ctx);
  const { is_active: _active, ...card } = t;
  const shown = !hiddenById(t.id);
  const active = !isOff(t, ctx.state);
  return ctx.raw(200, {
    success: true, data: { psychologist: { ...card, shown_on_site: shown, bookable: shown && active, can_use_paid: active } },
  }, PRIVATE);
}

/** hiddenAsUnknown('id'): a hidden person's details, plans and free times are only for their own clients. */
export const hiddenAsUnknown = (answer) => (ctx) => {
  if (!hiddenById(ctx.params.id)) return answer(ctx);
  return isTheirClient(ctx) ? ctx.raw(200, { success: true, data: answer(ctx) }, PRIVATE) : notFound(ctx);
};

/**
 * A row of GET /clients/packages with that person (koott-b cf1db68): six sessions, three left
 * to book. `copied`: from the old system, where the purchase itself names no therapist.
 */
export const heldPackage = (t, id, { copied = false } = {}) => ({
  id,
  package_id: `${t.id}-pkg-6`,
  psychologist_id: copied ? null : t.id,
  psychologist: { id: t.id, first_name: t.first_name, last_name: t.last_name, area_of_expertise: t.area_of_expertise, cover_image_url: t.cover_image_url, slug: t.slug ?? null },
  total_sessions: 6, completed_sessions: 3, remaining_sessions: 3, remaining_sessions_for_booking: 3,
  validity_days: 90, valid_until: '2027-02-18T11:04:00.000Z', purchased_at: '2026-11-20T11:04:00.000Z',
  total_amount: 7500, currency: 'INR',
  package: { id: `${t.id}-pkg-6`, session_count: 6, package_type: 'package_6', price: 7500 },
});

/** GET /clients/follow-up with paid sessions left at a hidden, working therapist. */
export const followUpFromPackage = (t, packageId, slots) => ({
  suggest: true,
  therapist: { id: t.id, name: `${t.first_name} ${t.last_name}`, designation: t.designation, photo: t.cover_image_url, bookable: false },
  package_id: packageId,
  last_session: { id: 'e2e-last-session', date: '2026-12-01', type: 'Package Session' },
  slots,
});
