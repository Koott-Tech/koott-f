// Step 7 of the beta's test day: demo.admin. The manual booking stays, with its payment proof (step 9
// opens it). The changed text goes back to what it was.
import { PNG, as, day, expect, freeDay, hour24, settings, signIn, test, therapist } from './world.mjs';

const { people } = settings;
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const nameOf = (p) => `${p.first_name || ''} ${p.last_name || ''}`.trim();

/** Picks a `day()` in the date field `label`, whose calendar opens on the month of `held`. */
async function pickDate(page, form, label, { iso, long }, held) {
  const button = form.getByRole('group', { name: label }).getByRole('button');
  const calendar = page.getByRole('dialog', { name: label });
  const month = (d) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));
  const soon = { timeout: 3000 };
  // The calendar closes when the form under it moves, as while it still slides in: then once more.
  await expect(async () => {
    if (await calendar.isVisible()) await calendar.getByRole('button', { name: 'Cancel' }).click(soon);
    await button.scrollIntoViewIfNeeded(soon);
    await button.click(soon);
    for (let i = month(held.iso); i < month(iso); i += 1) await calendar.getByRole('button', { name: 'Next' }).first().click(soon);
    await calendar.getByRole('button', { name: new RegExp(`\\b${long} ${iso.slice(0, 4)}`) }).click(soon);
    await calendar.getByRole('button', { name: 'Apply' }).click(soon);
    await expect(calendar).toBeHidden(soon);
  }).toPass({ timeout: 40_000 });
}

test('3. the admin: a booking by hand, moved; a therapist; a text of a page; the access log', async ({ page, undo }) => {
  const started = new Date(Date.now() - 60_000).toISOString();
  const me = await therapist();
  const client = await as('client', 'GET', '/clients/profile');
  const free = await freeDay(me.id, { from: 5, next: true });
  await signIn(page, 'admin', '/admin/bookings');
  const drawer = page.getByRole('dialog', { name: nameOf(client), exact: true });
  let id;

  await test.step('a booking by hand, with a payment proof', async () => {
    await page.getByRole('button', { name: 'New booking' }).click();
    const form = page.getByRole('dialog', { name: 'New booking' });
    await form.getByRole('combobox', { name: 'Client' }).fill(people.client);
    await page.getByRole('option', { name: new RegExp(`(^|\\s)${escape(people.client)}`) }).click();
    await form.getByRole('combobox', { name: 'Therapist' }).fill(people.therapist);
    await page.getByRole('option', { name: new RegExp(`(^|\\s)${escape(people.therapist)}`) }).click();
    await pickDate(page, form, 'Session date', free, day(0));
    await form.getByRole('group', { name: 'Free times' }).getByRole('button', { name: free.times[0], exact: true }).click();
    await form.getByLabel('Amount (₹)').fill('1');
    await form.locator('input[type="file"]').setInputFiles({ name: 'made-up-proof.png', mimeType: 'image/png', buffer: PNG });
    await expect(form.getByText('made-up-proof.png')).toBeVisible();
    const answer = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname.endsWith('/admin/bookings/manual'));
    await form.getByRole('button', { name: 'Create booking' }).click();
    const { data } = await (await answer).json();
    await expect(page.getByText('Booking created.')).toBeVisible();
    id = data.session?.id || data.id;
    expect(id, 'the new booking').toBeTruthy();
  });

  await test.step('found in the list; its drawer opens', async () => {
    await page.reload();
    await page.getByRole('searchbox', { name: 'Search bookings' }).or(page.getByRole('textbox', { name: 'Search bookings' })).fill(id);
    const row = page.getByRole('grid', { name: 'Bookings' }).or(page.getByRole('table', { name: 'Bookings' })).getByRole('row').filter({ hasText: nameOf(client) });
    await expect(row).toHaveCount(1);
    await row.getByText('₹1', { exact: true }).click(); // her name would open the client
    await expect(page).toHaveURL(new RegExp(`booking=${id}`));
    await expect(drawer).toBeVisible();
  });

  await test.step('"WhatsApp again" says that it was not sent', async () => {
    await drawer.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('dialog', { name: 'More actions' }).getByRole('button', { name: 'WhatsApp again: client', exact: true }).click();
    const question = page.getByRole('alertdialog');
    const said = page.getByText('WhatsApp messages of this kind are switched off, so it was not sent.');
    await expect(question.or(said).first()).toBeVisible();
    await question.getByRole('button', { name: 'Send again' }).click();
    await expect(said.first()).toBeVisible();
    await expect(page.getByText('WhatsApp took the message.')).toHaveCount(0);
  });

  await test.step('moved one day later, and still there after reloading', async () => {
    await page.goto(`/admin/bookings?booking=${id}`);
    await drawer.getByRole('button', { name: 'Reschedule', exact: true }).click();
    const form = page.getByRole('dialog', { name: 'Reschedule' });
    const to = day(free.plus + 1);
    await pickDate(page, form, 'New date', to, free);
    await form.getByRole('group', { name: 'Free times' }).getByRole('button', { name: free.nextTimes[0], exact: true }).click();
    await form.getByRole('button', { name: 'Reschedule', exact: true }).click();
    await expect(page.getByText(`${nameOf(client)}: rescheduled`).first()).toBeVisible();
    await page.reload();
    await expect(drawer).toBeVisible();
    const { sessions } = await as('therapist', 'GET', '/psychologists/sessions?limit=200');
    const now = sessions.find((s) => s.id === id);
    expect(now.scheduled_date).toBe(to.iso);
    expect(now.scheduled_time).toContain(hour24(free.nextTimes[0]));
  });

  await test.step('a therapist opened and saved without a change stays as it was', async () => {
    const before = await therapist();
    await page.goto(`/admin/therapists?therapist=${me.id}`);
    await page.getByRole('dialog', { name: new RegExp(escape(nameOf(me))) }).getByRole('button', { name: 'Edit profile' }).click();
    const form = page.getByRole('dialog', { name: 'Edit profile' });
    await expect(form.getByLabel('Email')).toHaveValue(people.therapist);
    await form.getByRole('button', { name: 'Update profile' }).click();
    await expect(page.getByText('Profile updated.').first()).toBeVisible();
    const { updated_at: a, ...after } = await therapist();
    const { updated_at: b, ...was } = before;
    expect(after).toEqual(was);
  });

  await test.step('one text of the FAQ page changed, on the site within a minute', async () => {
    const before = await as('admin', 'GET', '/pages/site_faq/content');
    const words = `Made up for the beta ${Date.now()}`;
    undo('the "Intro line" of the FAQ page (Edit pages, FAQ, History)', async () => {
      const now = await as('admin', 'GET', '/pages/site_faq/content');
      if (JSON.stringify(now.published)?.includes(words)) await as('admin', 'POST', '/pages/site_faq/publish', { data: before.published ?? {} });
      if (before.hasDraft) await as('admin', 'PUT', '/pages/site_faq/content', { data: before.draft });
      else if ((await as('admin', 'GET', '/pages/site_faq/content')).hasDraft) await as('admin', 'POST', '/pages/site_faq/discard-draft');
      const after = await as('admin', 'GET', '/pages/site_faq/content');
      expect(after.published ?? {}).toEqual(before.published ?? {});
      await expect.poll(async () => { await page.goto('/faq'); return page.getByText(words).count(); }, { timeout: 60_000, intervals: [2000] }).toBe(0);
    });
    await page.goto('/marketing/pages');
    await page.getByRole('button', { name: /^Edit content: FAQ/ }).click();
    const line = page.getByLabel('Intro line'); // in the first section, which is open
    await line.fill(words);
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(page.getByText('Published — the live page now shows this version.')).toBeVisible();
    await expect.poll(async () => { await page.goto('/faq'); return page.getByText(words).count(); }, { timeout: 60_000, intervals: [2000] }).toBeGreaterThan(0);
  });

  await test.step('the access log has a line for what was read', async () => {
    const { entries } = await as('admin', 'GET', `/leads/access-log?from=${encodeURIComponent(started)}&who=${encodeURIComponent(people.admin)}`);
    expect(entries.length, 'lines of this journey').toBeGreaterThan(0);
    await page.goto('/admin/access-log');
    await expect(page.getByRole('grid', { name: 'Access log' }).or(page.getByRole('table', { name: 'Access log' })).getByRole('row').nth(1)).toBeVisible();
  });
});
