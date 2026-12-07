// Formatting and links for the client drawer and the Clients page (admin
// redesign S3.2).

const IST = 'Asia/Kolkata';

/** Admin or Operations: the area a page sits in, from its path. */
export const areaBase = (pathname) => (String(pathname || '').startsWith('/operations') ? '/operations' : '/admin');

/** The Clients page of an area: /admin/users or /operations/clients. */
export const clientsPath = (pathname) => (areaBase(pathname) === '/operations' ? '/operations/clients' : '/admin/users');

/** A link that opens a client's drawer from anywhere: the Clients page with ?open=<id>. */
export const clientHref = (id, pathname) => `${clientsPath(pathname)}?open=${encodeURIComponent(id)}`;

/** A link that opens a booking's drawer on the Bookings page. */
export const bookingHref = (id, pathname) => `${areaBase(pathname)}/bookings?booking=${encodeURIComponent(id)}`;

/** Every booking of a client (clients.id) on the Bookings page. */
export const clientBookingsHref = (clientId, pathname) =>
  `${areaBase(pathname)}/bookings?status=all&client_id=${encodeURIComponent(clientId)}`;

const toDate = (value) => {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** "Mon, 7 Dec 2026, 10:30 am" in IST, from a session's scheduledAt (YYYY-MM-DDTHH:MM:SS+05:30). */
export function formatSessionWhen(scheduledAt) {
  const d = toDate(scheduledAt);
  if (!d) return '—';
  return d.toLocaleString('en-IN', {
    timeZone: IST,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** "7 Dec 2026" in IST. */
export function formatDay(iso) {
  const d = toDate(iso);
  if (!d) return '—';
  return d.toLocaleDateString('en-IN', { timeZone: IST, day: 'numeric', month: 'short', year: 'numeric' });
}

/** "7 Dec, 4:30 pm" in IST (timeline and notes). */
export function formatWhenShort(iso) {
  const d = toDate(iso);
  if (!d) return '';
  return d.toLocaleString('en-IN', { timeZone: IST, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

/** "₹1,500". */
export function formatMoney(amount) {
  const n = Number(amount);
  return Number.isFinite(n) ? `₹${n.toLocaleString('en-IN')}` : '—';
}

/** A summary session → the shape bookingFormat's chips read. */
export const asBooking = (s) => ({
  status: s?.status,
  session_type: s?.sessionType,
  scheduled_date: s?.scheduledAt ? String(s.scheduledAt).slice(0, 10) : null,
  scheduled_time: s?.scheduledAt ? String(s.scheduledAt).slice(11, 19) : null,
});

const PAYMENT_LABELS = {
  paid: 'Paid',
  success: 'Paid',
  completed: 'Paid',
  cash: 'Paid (cash)',
  pending: 'Pending',
  failed: 'Failed',
  refunded: 'Refunded',
  cancelled: 'Cancelled',
};
const PAID = ['paid', 'success', 'completed', 'cash'];

/** A payment's status → { label, color } (BoardUI Chip colours). */
export function paymentChip(status) {
  const s = String(status || '').toLowerCase();
  const label = PAYMENT_LABELS[s] || (s ? s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, ' ') : 'Unknown');
  const color = PAID.includes(s) ? 'lime' : s === 'failed' || s === 'refunded' ? 'rose' : s === 'pending' ? 'yellow' : 'neutral';
  return { label, color };
}

/** "Individual", "Couple package"… from a session type. */
export const sessionTypeLabel = (type) => {
  const t = String(type || '').replace(/_/g, ' ').trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
};

/* ------------------------------------------------- /admin/users list rows */

const clean = (v) => (v && v !== 'Not provided' ? String(v) : '');

/** A /admin/users row's display name (as the old Users page chose it). */
export function userName(user) {
  if (!user) return '';
  const first = user.profile?.first_name || '';
  const last = user.profile?.last_name || '';
  return (
    (first && last ? `${first} ${last}`.trim() : '') ||
    (user.name && user.name !== 'No Name' ? user.name : '') ||
    first ||
    clean(user.profile?.child_name) ||
    user.email?.split('@')[0] ||
    'No name'
  );
}

/** The id the client drawer opens with: the clients.id, else the users.id. */
export const drawerIdOf = (user) => String(user?.client_id || user?.profile?.client_id || user?.id || '');

/** The child's name and age, when known ("Anya, 7"). */
export function childLabel(user) {
  const name = clean(user?.profile?.child_name);
  const age = Number(user?.profile?.child_age) > 0 ? user.profile.child_age : null;
  if (!name && !age) return '';
  return [name, age ? `${age} y` : ''].filter(Boolean).join(', ');
}
