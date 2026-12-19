/**
 * Plain-language lines for /marketing/live events (koott-b marketing
 * controller): used by the old dashboard's live corner and the Highlights
 * live card. No personal details: page groups, region and device only.
 */
import { INRfull, N } from './ui';

const LIVE_PAGE = { home: 'the homepage', listing: 'the therapist list', profile: 'a therapist profile', booking: 'the booking page', payment: 'a payment page', blog: 'the blog', service: 'a service page', account: 'their account', topic: 'a topic page' };
const LIVE_TEXT = {
  page_view: (e) => `A visitor is viewing ${LIVE_PAGE[e.page] || 'a page'}.`,
  counsellor_profile_view: () => 'A visitor opened a therapist profile.',
  voice_intro_played: () => 'A visitor played a voice intro.',
  booking_started: () => 'A visitor started a booking.',
  phone_verified: () => 'A visitor verified their phone number.',
  slot_selected: () => 'A visitor picked a time slot.',
  registration_completed: () => 'A new account was created.',
  checkout_started: () => 'A visitor reached checkout.',
  payment_opened: () => 'A visitor opened the payment window.',
  payment_attempt_failed: () => 'A payment attempt failed.',
  payment_failed: () => 'A payment order failed.',
  booking_completed: (e) => `New paid booking${e.value ? ` · ${INRfull(e.value)}` : ''}.`,
  contact_clicked: (e) => `A visitor tapped ${{ phone: 'call', email: 'email' }[e.method] || 'WhatsApp'}.`,
};
export const liveText = (e) => (LIVE_TEXT[e.name] || (() => 'Activity on the site.'))(e);
export const liveMeta = (e) => [e.region, e.device && e.device[0].toUpperCase() + e.device.slice(1)].filter(Boolean).join(' · ');
export const ago = (iso) => { const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000)); return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)}m ago` : `${Math.round(s / 3600)}h ago`; };
/** "3 live visitors", "1 live visitor", "No live visitors". */
export const liveCount = (n) => (n ? `${N(n)} live visitor${n === 1 ? '' : 's'}` : 'No live visitors');
