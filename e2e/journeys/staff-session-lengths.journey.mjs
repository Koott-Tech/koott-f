// Story 5.8: staff move, transfer and follow up a session at its own length. Admin Bookings
// in a browser: Reschedule, Transfer and Book next for a couple's older package (typed
// `package`), a psychiatrist's 15-minute consultation and a child specialist's session,
// checking which free times koott-b is asked for and what it is sent. Two koott-b: one that
// sends `session_minutes` and cuts every type (`now`), and one from before 5.8 (`before`),
// which answers 50-minute starts for a word it doesn't know. Everyone here is made up.
import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { openAs } from '../support/smoke.mjs';

const WHATS_NEW_VERSION = fs.readFileSync(new URL('../../src/components/admin/tour/tours.js', import.meta.url), 'utf8')
  .match(/WHATS_NEW_VERSION = '([^']+)'/)[1];

/* The day after tomorrow, on India's calendar (the browser's zone in the journeys). */
const inIndia = (at, options) => new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', ...options }).format(at);
const monthsOf = (at) => Number(inIndia(at, { year: 'numeric' })) * 12 + Number(inIndia(at, { month: 'numeric' }));
const NOW = new Date();
const THEN = new Date(NOW.getTime() + 2 * 86_400_000);
const DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(THEN);

const THERAPISTS = [
  { id: 'p1', first_name: 'Ravi', last_name: 'Rao', email: 'ravi@example.test' },
  { id: 'p2', first_name: 'Meera', last_name: 'Nair', email: 'meera@example.test' },
];
const MINUTES = { individual: 50, couple: 80, psychiatry_15: 15, cs_init_child: 90 };

const label = (t) => `${Math.floor(t / 60) % 12 || 12}:${String(t % 60).padStart(2, '0')} ${t < 720 ? 'AM' : 'PM'}`;
/** The starts of a 9:00 to 14:00 day: the length and a 10-minute break, over and over. */
const startsOf = (minutes) => {
  const list = [];
  for (let t = 540; t + minutes <= 840; t += minutes + 10) list.push(label(t));
  return list;
};

function koottB(version, session) {
  const freeTimes = ({ query }) => {
    const known = version === 'now' || !String(query.get('type')).startsWith('cs_');
    const minutes = (known && MINUTES[query.get('type')]) || 50;
    return {
      ...(version === 'now' ? { sessionMinutes: minutes } : {}),
      availability: [{ date: query.get('startDate'), is_available: true, available_slots: startsOf(minutes) }],
    };
  };
  return {
    'GET /admin/sessions/all': { sessions: [session], pagination: { total: 1, page: 1, limit: 50 } },
    [`GET /admin/sessions/${session.id}`]: { session },
    'GET /admin/psychologists': THERAPISTS,
    'GET /admin/psychologists/p1/availability': freeTimes,
    [`PUT /admin/sessions/${session.id}`]: { ...session, status: 'rescheduled' },
    [`POST /admin/sessions/${session.id}/transfer`]: { newMeetLink: 'https://meet.example.test/x' },
    'POST /admin/bookings/book-package-next-session': { id: 's-next' },
  };
}

async function pickDate(page, form, name) {
  await form.getByRole('group', { name }).getByRole('button').click();
  const calendar = page.getByRole('dialog', { name });
  // Once it has opened: a day pressed while it still grows scrolls the page, which closes it.
  await calendar.evaluate((el) => Promise.all(document.getAnimations()
    .filter((a) => a.effect.target.contains(el)).map((a) => a.finished)));
  // Only at a month's end; the first Next is the arrow (react-aria keeps a hidden one for screen readers).
  for (let i = monthsOf(NOW); i < monthsOf(THEN); i += 1) await calendar.getByRole('button', { name: 'Next' }).first().click();
  // "Friday, 25 December 2026", in the journeys' own language (en-IN).
  const day = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', year: 'numeric' }).format(THEN);
  await calendar.getByRole('button', { name: new RegExp(`, ${day}`) }).click();
  await calendar.getByRole('button', { name: 'Apply' }).click();
  await expect(calendar).toBeHidden();
}

// [koott-b, package type, session type, minutes, the free times shown, every type asked for, the second start]
const CASES = [
  ['now', 'package', 'couple', 80, 80, ['couple'], '10:30 AM', '10:30:00'],
  ['before', 'package', 'couple', 80, 80, ['couple'], '10:30 AM', '10:30:00'],
  ['now', 'psychiatry_15', 'individual', 15, 15, ['psychiatry_15'], '9:25 AM', '09:25:00'],
  ['before', 'psychiatry_15', 'individual', 15, 15, ['psychiatry_15'], '9:25 AM', '09:25:00'],
  ['now', 'cs_init_child', 'individual', 90, 90, ['cs_init_child'], '10:40 AM', '10:40:00'],
  ['before', 'cs_init_child', 'individual', 90, 80, ['cs_init_child', 'couple'], '10:30 AM', '10:30:00'],
];

for (const [version, package_type, session_type, minutes, cutFor, types, start, sent] of CASES) {
  test(`${package_type} (${session_type}), koott-b ${version} 5.8: staff reschedule, transfer and book next at ${minutes} minutes`, async ({ browser }, testInfo) => {
    const session = {
      id: 's1', status: 'booked', client_id: 'c1', psychologist_id: 'p1', package_id: 'k-1', session_type,
      client: { id: 'c1', first_name: 'Asha', last_name: 'Menon', phone_number: '+919999999999', user: { email: 'asha@example.test' } },
      psychologist: { id: 'p1', first_name: 'Ravi', last_name: 'Rao' },
      package: { id: 'k-1', package_type, session_count: 3, total_sessions: 3, completed_sessions: 1, remaining_sessions: 2 },
      scheduled_date: DAY, scheduled_time: '18:00:00', price: 1500, payment_status: 'paid', created_at: '2026-12-01T10:00:00.000Z',
      ...(version === 'now' ? { session_minutes: minutes } : {}),
    };
    const tab = await openAs(browser, testInfo, 'admin', { viewport: { width: 1280, height: 900 } });
    const { page } = tab;
    const find = (method, path) => tab.requests.filter((r) => r.method === method && r.path === path);
    const typesAsked = () => find('GET', '/admin/psychologists/p1/availability').map((r) => r.query.type);
    const openForm = async (action, name) => {
      await page.goto('/admin/bookings?booking=s1');
      const drawer = page.getByRole('dialog', { name: 'Asha Menon' });
      await expect(drawer).toBeVisible();
      if (action !== 'Reschedule') await drawer.getByRole('button', { name: 'More actions' }).click(); // Reschedule has a button of its own
      const buttons = action === 'Reschedule' ? drawer : page.getByRole('dialog', { name: 'More actions' });
      await buttons.getByRole('button', { name: action, exact: true }).click();
      return page.getByRole('dialog', { name, exact: true });
    };
    const times = (form) => form.getByRole('group', { name: 'Free times' }).getByRole('button');
    try {
      await page.addInitScript((v) => localStorage.setItem('koott.admin.whatsNew.intro', v), WHATS_NEW_VERSION);
      tab.setApi(koottB(version, session));

      const reschedule = await openForm('Reschedule', 'Reschedule');
      await pickDate(page, reschedule, 'New date');
      await expect(times(reschedule)).toHaveText(startsOf(cutFor));
      expect(typesAsked()).toEqual(types);
      await reschedule.getByRole('button', { name: start, exact: true }).click();
      await reschedule.getByRole('button', { name: 'Reschedule' }).click();
      await expect(reschedule).toBeHidden();
      expect(find('PUT', '/admin/sessions/s1')[0].body).toMatchObject({ scheduled_date: DAY, scheduled_time: sent });

      const transfer = await openForm('Transfer therapist', 'Transfer to another therapist');
      await expect(transfer.getByRole('spinbutton', { name: 'Length (minutes)' }).or(transfer.getByRole('textbox', { name: 'Length (minutes)' }))).toHaveValue(String(minutes));
      await transfer.getByRole('combobox', { name: 'New therapist' }).fill('Meera');
      await page.getByRole('option', { name: /Meera Nair/ }).click();
      await transfer.getByRole('button', { name: 'Transfer' }).click();
      await expect(transfer).toBeHidden();
      expect(find('POST', '/admin/sessions/s1/transfer').map((r) => r.body)).toEqual([
        { new_psychologist_id: 'p2', ...(version === 'now' ? {} : { new_duration: minutes }) },
      ]);

      const before = typesAsked().length;
      const next = await openForm('Book next session', 'Book next session');
      await expect(next.getByRole('radio', { checked: true })).toHaveText(String(minutes));
      await pickDate(page, next, 'Date');
      await expect(times(next)).toHaveText(startsOf(cutFor));
      expect(typesAsked().slice(before)).toEqual(types);
      await next.getByRole('button', { name: start, exact: true }).click();
      await expect(next.getByText(`${start} · ${minutes} min`)).toBeVisible();
      await next.getByRole('button', { name: 'Book next session' }).click();
      await expect(next).toBeHidden();
      expect(find('POST', '/admin/bookings/book-package-next-session').map((r) => r.body)).toEqual([{
        client_id: 'c1', package_id: 'k-1', package_group_id: null, scheduled_date: DAY, scheduled_time: sent,
        ...(version === 'now' ? {} : { duration_minutes: minutes }),
      }]);
      expect(tab.errors, 'no uncaught or console errors').toEqual([]);
    } finally {
      await tab.close();
    }
  });
}
