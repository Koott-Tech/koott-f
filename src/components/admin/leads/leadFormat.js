// Labels and small formatters for the Leads page (admin redesign S3.4).
// The five stages, sources and lost reasons are the old pipeline's
// (src/components/ops/LeadsPipeline.jsx), kept the same so the server's
// values read the same everywhere.

/** The five stages, in pipeline order. chip: a BoardUI Chip colour; dot: a theme colour class. */
export const STAGES = [
  { value: 'new', label: 'New', chip: 'blue', dot: 'bg-sky-500' },
  { value: 'contacted', label: 'Contacted', chip: 'purple', dot: 'bg-indigo-500' },
  { value: 'follow_up', label: 'Follow-up', chip: 'yellow', dot: 'bg-amber-500' },
  { value: 'converted', label: 'Converted', chip: 'lime', dot: 'bg-emerald-500' },
  { value: 'lost', label: 'Lost', chip: 'neutral', dot: 'bg-neutral-400' },
];
export const STAGE_VALUES = STAGES.map((s) => s.value);
/** Stages still being worked; the board shows these unless asked for all. */
export const OPEN_STAGES = ['new', 'contacted', 'follow_up'];
export const CLOSED_STAGES = ['converted', 'lost'];

export const stageOf = (value) => STAGES.find((s) => s.value === value) ?? { value, label: value || '—', chip: 'neutral', dot: 'bg-neutral-400' };

export const SOURCE_LABEL = {
  booking: 'Booking form',
  contact: 'Contact form',
  event: 'Event',
  assessment: 'Assessment',
  ad: 'Ad',
  manual: 'Added by hand',
  phone: 'Phone call',
  whatsapp: 'WhatsApp',
  referral: 'Referral',
  newsletter: 'Newsletter',
};
/** Sources a person can pick when adding a lead by hand. */
export const MANUAL_SOURCES = ['phone', 'whatsapp', 'referral', 'ad', 'event', 'manual'];

export const LOST_REASONS = [
  'Not interested',
  'Price',
  'Wanted in-person',
  'Chose another provider',
  'Stopped replying',
  'Wrong number',
  'Not the right fit',
];

export const CONTACT_LABEL = { call: 'Call', whatsapp: 'WhatsApp', email: 'Email' };

export const sourceLabel = (source) => SOURCE_LABEL[source] || source || 'Unknown source';

/** "Booking form · Therapy page" */
export const sourceText = (lead) =>
  `${sourceLabel(lead?.source)}${lead?.source_detail ? ` · ${lead.source_detail}` : ''}`;

export const leadName = (lead) => lead?.name || lead?.phone || lead?.email || 'Lead';

export const waLink = (phone) => `https://wa.me/${String(phone || '').replace(/\D/g, '')}`;

/** "5m ago", "3h ago", "2d ago". */
export function ago(iso, now = Date.now()) {
  if (!iso) return '';
  const m = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (m < 60) return `${m}m ago`;
  if (m < 48 * 60) return `${Math.round(m / 60)}h ago`;
  return `${Math.round(m / 1440)}d ago`;
}

const IST = 'Asia/Kolkata';

/** "3 Dec, 10:30 am" in India time ('' for none). */
export function formatWhen(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: IST });
}

/** ISO → { date: 'YYYY-MM-DD', time: 'HH:MM' } in India time; empty strings for none. */
export function splitIst(iso) {
  if (!iso) return { date: '', time: '' };
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return { date: '', time: '' };
  const s = new Date(t + 330 * 60000).toISOString();
  return { date: s.slice(0, 10), time: s.slice(11, 16) };
}

/** { date, time } in India time → ISO, or null when there is no date. No time → 10:00. */
export function joinIst(date, time) {
  if (!date) return null;
  const hhmm = /^\d{2}:\d{2}$/.test(time || '') ? time : '10:00';
  return new Date(`${date}T${hhmm}:00+05:30`).toISOString();
}

/** Chips for a lead: stage, plus the warnings the old cards showed. */
export function leadChips(lead, { withStage = true } = {}) {
  const chips = [];
  if (withStage) {
    const s = stageOf(lead?.stage);
    chips.push({ id: 'stage', label: s.label, color: s.chip });
  }
  if (lead?.waitingTooLong) chips.push({ id: 'waiting', label: 'Not contacted 2h+', color: 'rose' });
  if (lead?.followUpDue) chips.push({ id: 'due', label: 'Follow-up due', color: 'orange' });
  return chips;
}

/** 'user:<id>' or 'psychologist:<id>' for the signed-in person (tasks and lead owners). */
export function meKeyOf(user) {
  if (!user?.id) return null;
  return `${user.role === 'psychologist' ? 'psychologist' : 'user'}:${user.id}`;
}

/** The lead's owner as a people key, or null. */
export const ownerKeyOf = (lead) => (lead?.owner_id ? `${lead.owner_type}:${lead.owner_id}` : null);
