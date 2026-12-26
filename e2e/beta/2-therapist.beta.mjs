// Step 6 of the beta's test day: the therapist's own pages. The free time and the blocked day are put
// back. A session of today that is over is made first, as demo.admin, and stays, done, with its file.
import { as, expect, freeDay, freeTimes, hour24, settings, signIn, test, therapist } from './world.mjs';

const { people } = settings;
const nameOf = (p) => `${p.first_name || ''} ${p.last_name || ''}`.trim();

/** The hours that "Edit availability" shows; one before 9 or after 18 can only be taken away in Settings. */
const EDITABLE = Array.from({ length: 10 }, (_, i) => `${String(i + 9).padStart(2, '0')}:00`);

/** A moment that has just passed, in India, in this month: the page's list shows the month it is in. */
function justOver() {
  const now = new Date(Date.now() + 330 * 60_000);
  const then = new Date(now - 2 * 36e5);
  const at = then.getUTCMonth() === now.getUTCMonth() ? then : new Date(now.toISOString().slice(0, 8) + '01T00:00:00Z');
  return { date: at.toISOString().slice(0, 10), time: at.toISOString().slice(11, 16) };
}

test('2. the therapist: the list, a free time, a session done, a blocked day', async ({ page, undo }) => {
  const me = await therapist();
  const client = await as('client', 'GET', '/clients/profile');
  const over = justOver();
  const made = await as('admin', 'POST', '/admin/bookings/record-only', {
    client_id: client.client_id, psychologist_id: me.id, session_type: 'individual', scheduled_date: over.date, scheduled_time: over.time,
    amount: 1, payment_method: 'cash', payment_received_date: over.date, status: 'booked', notes: 'Made by the beta journey', request_key: crypto.randomUUID(),
  });
  const id = made.session?.id || made.id;
  expect(id, 'the session made for this journey').toBeTruthy();

  await signIn(page, 'therapist', '/psychologist/sessions');
  const search = page.getByPlaceholder('Search by client name');
  const row = page.getByRole('row').filter({ hasText: nameOf(client) });

  await test.step('the list shows the booking, and the same after reloading', async () => {
    await search.fill(nameOf(client));
    await expect(row.first()).toBeVisible();
    await page.reload();
    await search.fill(nameOf(client));
    await expect(row.first()).toBeVisible();
  });

  await test.step('she marks it done, with a note and a small file', async () => {
    const { sessions } = await as('therapist', 'GET', '/psychologists/sessions?limit=200');
    const open = sessions.filter((s) => s.scheduled_date === over.date && String(s.scheduled_time).startsWith(over.time));
    expect(open.map((s) => s.id)).toContain(id);
    const [h, m] = over.time.split(':').map(Number);
    const clock = new RegExp(`${h % 12 || 12}:${String(m).padStart(2, '0')}\\s*${h < 12 ? 'AM' : 'PM'}`, 'i');
    await row.filter({ hasText: clock }).getByRole('button', { name: 'Finish' }).first().click();
    const form = page.getByRole('dialog', { name: 'Complete Session' });
    const text = (name) => form.getByRole('textbox', { name }).first();
    await expect(form).toBeVisible();
    await expect(form.getByRole('status').filter({ hasText: 'Fetching' })).toHaveCount(0);
    for (const [name, value] of [[/Age Group/, '35-44'], [/Gender/, 'Female'], [/How long/, '1+ year'], [/How aware/, 'Very aware'], [/tried therapy/, 'Yes']]) {
      await form.getByRole('combobox', { name }).first().selectOption(value);
    }
    for (const name of [/Location/, /Main Concern/, /What made/, /common thought/, /Opening Statement/, /Visible to Client/, /To Operation/]) await text(name).fill('Made up for the beta');
    await form.locator('input[type="file"]').setInputFiles({ name: 'made-up.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n% made up\n') });
    await expect(form.getByRole('button', { name: 'Remove made-up.pdf' })).toBeVisible();
    await form.getByRole('button', { name: 'Complete Session' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Session finished successfully' })).toBeVisible();
    const after = await as('therapist', 'GET', '/psychologists/sessions?limit=200');
    const done = after.sessions.find((s) => s.id === id);
    expect(done.status).toBe('completed');
    expect(JSON.stringify(done)).toContain('/session-attachments/');
  });

  await test.step('she takes one free time away; a visitor no longer sees it', async () => {
    const free = await freeDay(me.id, { from: 4, least: 2 });
    const time = free.times.filter((t) => EDITABLE.includes(hour24(t))).at(-1);
    expect(time, `an hour of ${free.iso} that the page can change`).toBeTruthy();
    const change = (what) => as('therapist', 'PUT', '/psychologists/availability', { date: free.iso, add: [], remove: [], ...what });
    undo(`the free time ${free.iso} ${time} of ${people.therapist}`, async () => {
      if ((await freeTimes(me.id, free.plus))[free.iso]?.includes(time)) return;
      await change({ add: [hour24(time)] });
      expect((await freeTimes(me.id, free.plus))[free.iso]).toContain(time);
    });
    await page.goto('/psychologist/availability');
    await page.locator('#date-filter').fill(free.iso);
    await page.getByRole('button', { name: 'Edit availability' }).first().click();
    const hour = page.getByRole('button', { name: time, exact: true });
    await expect(hour).toHaveAttribute('aria-pressed', 'true');
    await hour.click();
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Availability updated successfully').first()).toBeVisible();
    await expect.poll(async () => (await freeTimes(me.id, free.plus))[free.iso] || []).not.toContain(time);
    await page.reload();
    await page.locator('#date-filter').fill(free.iso);
    await page.getByRole('button', { name: 'Edit availability' }).first().click();
    await expect(hour).toHaveAttribute('aria-pressed', 'false');
  });

  await test.step('she blocks a day in Settings; it is gone for visitors', async () => {
    const free = await freeDay(me.id, { from: 7 });
    const blocks = async () => (await as('therapist', 'GET', '/psychologists/date-blocks')).filter((b) => String(b.date).slice(0, 10) === free.iso);
    expect(await blocks(), 'blocks of this day before').toEqual([]);
    undo(`the blocked day ${free.iso} of ${people.therapist}`, async () => {
      for (const block of await blocks()) await as('therapist', 'DELETE', `/psychologists/date-blocks/${block.id}`);
      expect((await freeTimes(me.id, free.plus))[free.iso]).toEqual(free.times);
    });
    await page.goto('/psychologist/settings');
    await page.locator('#block-date').fill(free.iso);
    await page.getByRole('radio', { name: 'The whole day' }).check();
    await page.getByRole('button', { name: 'Block this time' }).click();
    await expect(page.getByText(/is blocked/).first()).toBeVisible();
    await page.reload();
    await expect(page.getByRole('button', { name: /^Unblock / }).first()).toBeVisible();
    expect(await blocks()).toHaveLength(1);
    await expect.poll(async () => (await freeTimes(me.id, free.plus))[free.iso] || []).toEqual([]);
  });

  await test.step("another therapist's clients are not visible", async () => {
    const [mine, theirs] = await Promise.all(['therapist', 'otherTherapist'].map(async (who) => (await as(who, 'GET', '/psychologists/sessions?limit=200')).sessions.map((s) => s.id)));
    expect(mine).toContain(id);
    expect(mine.filter((s) => theirs.includes(s))).toEqual([]);
  });
});
