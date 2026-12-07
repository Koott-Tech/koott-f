/**
 * The detailed reports (Wix "All Reports"), one page each at
 * /marketing/reports/<k> (admin redesign S7.2). Real-time has its own page,
 * /marketing/real-time. Data: GET /marketing/report/<k> (koott-b
 * marketingController: totals only, no personal details).
 */

export const REPORTS = [
  { k: 'traffic-over-time', grp: 'Traffic', t: 'Traffic over Time', d: 'Learn which days or months get the most site visits.' },
  { k: 'traffic-sources', grp: 'Traffic', t: 'Top Traffic Sources', d: 'See where your site visitors come from.' },
  { k: 'location', grp: 'Traffic', t: 'Traffic by Location', d: 'Find out where visitors to your site come from.' },
  { k: 'page-visits', grp: 'Behavior', t: 'Page Visits', d: 'Learn what the most popular pages on your site are.' },
  { k: 'button-clicks', grp: 'Behavior', t: 'Button Clicks', d: 'Find out which buttons on your site get clicked the most.' },
  { k: 'blog-posts', grp: 'Blog', t: 'Top Blog Posts', d: 'See which posts had the most views.' },
  { k: 'blog-time', grp: 'Blog', t: 'Blog Activity by Time of Day', d: 'Discover the best hours in each day to publish new posts.' },
  { k: 'search-queries', grp: 'Marketing', t: 'Top Search Queries on Google', d: 'See how your site performed for different Google searches.' },
  { k: 'booking-funnel', grp: 'Bookings', t: 'Booking Funnel', d: 'How far people get towards a booking, and where they stop.' },
  { k: 'therapist-performance', grp: 'Bookings', t: 'Therapist Performance', d: 'Profile views, booking starts, bookings and revenue per therapist.' },
  { k: 'journeys', grp: 'Visitors', t: 'Visitor Journeys', d: 'Every session, in order: how it arrived, what it saw, how far it got.' },
  { k: 'campaigns', grp: 'Marketing', t: 'Marketing Campaigns', d: 'What each tagged campaign brought, from first visit to paid booking.' },
  { k: 'technical', grp: 'Technical', t: 'Technical Performance', d: 'Core Web Vitals from real visits, and the errors people hit.' },
  { k: 'realtime', grp: 'Visitors', t: 'Real-Time Activity', d: 'Who is on the site right now, and what each session has done.' },
  { k: 'custom', grp: 'Custom', t: 'Custom Report', d: 'Pick the dimensions and events, save the ones you use often.' },
];

export const REPORT_GROUPS = [...new Set(REPORTS.map((r) => r.grp))];

export const findReport = (name) => REPORTS.find((r) => r.k === name) || null;

/** Plain names for the dimensions a custom report can group by. */
export const DIM_NAME = {
  day: 'Date', dow: 'Weekday', hour: 'Hour of day', channel: 'Traffic category', utm_source: 'Source',
  utm_medium: 'Medium', utm_campaign: 'Campaign', device_class: 'Device', region: 'Country', city: 'City',
  page_path: 'Page', page_group: 'Page group', page_topic: 'Page topic', landing_group: 'Landing group',
  landing_topic: 'Landing topic', element: 'Button', target: 'Link target', psychologist_id: 'Therapist',
};

/** Plain names for the events that are not funnel steps (the journey timeline). */
export const EVENT_NAME = {
  page_view: 'Viewed a page', page_engaged: 'Stayed on the page', scroll_depth: 'Scrolled',
  ui_click: 'Clicked something', filter_applied: 'Filtered the list', contact_clicked: 'Clicked to contact',
  voice_intro_played: 'Played a voice intro', booking_step_error: 'Hit an error in booking',
  payment_attempt_failed: 'Payment failed', payment_dismissed: 'Closed the payment window',
  js_error: 'Page error', api_error: 'Request failed', login_completed: 'Signed in',
  registration_completed: 'Created an account', popup_shown: 'Saw a popup', popup_action: 'Acted on a popup',
  popup_dismissed: 'Closed a popup',
};

/** Each report's options and the default for each. */
export const DEFAULT_OPTIONS = Object.freeze({
  grain: 'day', model: 'last_non_direct', group: 'page', measure: null, device: '', channel: '',
  stage: '', booked: '', minutes: 15, dims: ['page_group'], events: [],
});

/** The query a report's options add to GET /marketing/report/<name>. */
export function reportExtra(name, opt) {
  switch (name) {
    case 'traffic-over-time': return `&grain=${opt.grain}`;
    case 'traffic-sources': return `&model=${opt.model}`;
    case 'page-visits': return `&group=${opt.group}`;
    case 'booking-funnel': return `${opt.device ? `&device=${opt.device}` : ''}${opt.channel ? `&channel=${opt.channel}` : ''}`;
    case 'custom': return `&dims=${(opt.dims || []).join(',')}&events=${(opt.events || []).join(',')}`;
    case 'realtime': return `&minutes=${opt.minutes || 15}`;
    case 'journeys': return `${opt.stage ? `&stage=${opt.stage}` : ''}${opt.booked ? `&booked=${opt.booked}` : ''}`;
    default: return '';
  }
}

/** A CSV of every column (including ones hidden on small screens). */
export function toCsv(cols, rows) {
  const cell = (v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.map((c) => cell(c.h)).join(','), ...rows.map((r) => cols.map((c) => cell(c.csv ? c.csv(r) : r[c.k])).join(','))].join('\n');
}
