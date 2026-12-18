// Story 16.3 (16.3d Event pages), requirement 2: what the event page editor
// saves is unchanged. Written and passed against today's pages (the new-page
// form at /admin/events-cms/create and the builder at
// /admin/events-cms/[id]/edit, which /marketing re-exports) before the editor
// moved onto BoardUI parts, then passed unchanged on the rebuilt editor.
//
// - A new event page: the title fills the slug and SEO fields until they are
//   typed over; POST /event-pages/admin with each field as the page sent it,
//   then on to the new page's editor.
// - Marketing's new page with only a title: the filled-in values, as Draft,
//   and the way on is /marketing/events-cms.
// - The check before a create (a blank slug sends nothing).
// - The richest event page (e2e/support/fixtures/editors/events.json `record`)
//   opened and saved without a change: the PUT body equals what was loaded,
//   field by field, cms_data included.
// - Marketing's edit with every field kind changed (fixture `edit`): selects,
//   text, long text, an image upload, an image URL typed, the event mode that
//   shows the location field, a material added by upload and one removed.
// - A save koott-b refuses shows its message; a page that won't load offers
//   the way back.
//
// Fields are found by the words on screen: a field by its label, a section by
// its heading, a button by its name, so the test reads the same on both pages.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { openAs } from './support/smoke.mjs';

// The admin's "What's new" intro (seen once per version) covers the page: mark it seen.
const WHATS_NEW_VERSION = readFileSync(new URL('../src/components/admin/tour/tours.js', import.meta.url), 'utf8')
  .match(/WHATS_NEW_VERSION = '([^']+)'/)[1];
const FIXTURE = JSON.parse(readFileSync(new URL('./support/fixtures/editors/events.json', import.meta.url), 'utf8'));
const { create: NEW_PAGE, record: RICH, edit: EDIT } = FIXTURE;
const CMS = RICH.cms_data;

/** The row fields an edit sends, in its order; cms_data is the whole tree. */
const saved = (row) => ({
  status: row.status,
  seo_title: row.seo_title,
  seo_description: row.seo_description,
  canonical_url: row.canonical_url,
  cms_data: row.cms_data,
});
const sent = (requests, method, path) => requests.filter((r) => r.method === method && r.path === path);
const LIST_API = { 'GET /event-pages/admin': { pages: [], pagination: { page: 1, limit: 200, total: 0 } } };
const NEW_ROW = { id: 'ep-new', slug: NEW_PAGE.slug, status: NEW_PAGE.status, seo_title: '', seo_description: '', canonical_url: '', cms_data: {} };
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A field's label (or a label-like element) by its whole words. */
const labelOf = (page, label) => page
  .locator('main#admin-main :is(label, [data-label])')
  .filter({ hasText: new RegExp(`^\\s*${escape(label)}\\s*\\*?\\s*$`) })
  .first();

/** The control that follows a field's label (an input, textarea, select, or a select's button). */
const field = (page, label) => labelOf(page, label)
  .locator('xpath=following::*[self::input[not(@type="file")] or self::textarea or self::select or self::button][1]');

/** The file input that follows a field's label or a section's heading. */
const fileAfter = (anchor) => anchor.locator('xpath=following::input[@type="file"][1]');

/**
 * Pick an option of a labelled select (a native one, or a select that opens a list).
 * BoardUI's list (16.3d) is a non-modal popover: React Aria shuts it when the panel
 * scrolls under it, and the browser reports the scroll that brought an off-screen
 * trigger into view only after the click, so the list is opened again until the
 * pick lands (as 16.3c's builderFields.choose). The pick is made in this field's own
 * list, and the list is let go before the next step: it fades out for a moment, and
 * Method and Event Mode share their options' words.
 */
async function choose(page, label, option) {
  const control = field(page, label);
  if ((await control.evaluate((el) => el.tagName)) === 'SELECT') {
    await control.selectOption({ label: option });
  } else {
    const list = page.getByRole('listbox', { name: label, exact: true });
    await expect(async () => {
      if (!(await list.isVisible())) await control.click();
      await list.getByRole('option', { name: option, exact: true }).click({ timeout: 2000 });
    }).toPass({ timeout: 15000 });
    await expect(list).toHaveCount(0);
  }
  await expect.poll(() => shown(page, label)).toBe(option);
}

/** The option a labelled select shows. */
const shown = (page, label) => field(page, label).evaluate((el) => (el.tagName === 'SELECT' ? el.selectedOptions[0]?.text : el.textContent).trim());

/** A small file to hand an upload. */
const file = (name, mimeType) => ({ name, mimeType, buffer: Buffer.from(`e2e ${name}`) });

/** A tab signed in as `role`, the intro already seen. */
async function open(browser, testInfo, role) {
  const t = await openAs(browser, testInfo, role);
  await t.page.addInitScript((v) => localStorage.setItem('koott.admin.whatsNew.intro', v), WHATS_NEW_VERSION);
  return t;
}

let tab;
test.afterEach(async () => {
  await tab?.close();
  tab = null;
});

test('a new event page fills its slug and SEO from the title, then sends each field as typed', async ({ browser }, testInfo) => {
  tab = await open(browser, testInfo, 'admin');
  const { page, requests } = tab;
  tab.setApi({ ...LIST_API, 'POST /event-pages/admin': { id: 'ep-new' }, 'GET /event-pages/admin/ep-new': NEW_ROW });
  await page.goto('/admin/events-cms/create');
  await expect(page.getByText('New event page', { exact: true })).toBeVisible();
  await expect(page.getByText('Content uses site defaults until you edit sections.', { exact: true })).toBeVisible();
  await expect(page.getByPlaceholder('e.g. Parenting Communication Workshop', { exact: true })).toBeVisible();
  await expect(page.getByText('Public URL: /event-details/your-event-slug', { exact: true })).toBeVisible();
  expect(await shown(page, 'Status')).toBe('Draft');

  // The title fills the slug and both SEO fields.
  await field(page, 'Event title').fill(NEW_PAGE.title);
  await expect(field(page, 'URL slug')).toHaveValue(NEW_PAGE.auto_slug);
  await expect(field(page, 'SEO title')).toHaveValue(NEW_PAGE.auto_seo_title);
  await expect(field(page, 'SEO description')).toHaveValue(NEW_PAGE.auto_seo_description);
  await expect(page.getByText(`Public URL: /event-details/${NEW_PAGE.auto_slug}`, { exact: true })).toBeVisible();

  // Typed over, they stay as typed when the title changes again.
  await field(page, 'URL slug').fill(NEW_PAGE.slug_typed);
  await choose(page, 'Status', NEW_PAGE.status_label);
  await field(page, 'SEO title').fill(NEW_PAGE.seo_title);
  await field(page, 'SEO description').fill(NEW_PAGE.seo_description);
  await field(page, 'Event title').fill(`${NEW_PAGE.title} 2027`);
  await expect(field(page, 'URL slug')).toHaveValue(NEW_PAGE.slug_typed);
  await expect(field(page, 'SEO title')).toHaveValue(NEW_PAGE.seo_title);
  await expect(field(page, 'SEO description')).toHaveValue(NEW_PAGE.seo_description);

  await page.getByRole('button', { name: 'Create & edit content', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/events-cms\/ep-new\/edit$/);
  expect(sent(requests, 'POST', '/event-pages/admin').map((r) => r.body)).toEqual([{
    slug: NEW_PAGE.slug,
    status: NEW_PAGE.status,
    seo_title: NEW_PAGE.seo_title,
    seo_description: NEW_PAGE.seo_description,
    canonical_url: `https://www.koott.in/event-details/${NEW_PAGE.slug}`,
    cms_data: {},
  }]);
});

test('Marketing: a new page with only a title sends the filled-in values as a draft', async ({ browser }, testInfo) => {
  tab = await open(browser, testInfo, 'marketing');
  const { page, requests } = tab;
  tab.setApi({ ...LIST_API, 'POST /event-pages/admin': { id: 'ep-new' }, 'GET /event-pages/admin/ep-new': NEW_ROW });
  await page.goto('/marketing/events-cms/create');
  await expect(page.getByText('New event page', { exact: true })).toBeVisible();
  await field(page, 'Event title').fill(NEW_PAGE.title);
  await page.getByRole('button', { name: 'Create & edit content', exact: true }).click();
  await expect(page).toHaveURL(/\/marketing\/events-cms\/ep-new\/edit$/);
  expect(sent(requests, 'POST', '/event-pages/admin').map((r) => r.body)).toEqual([{
    slug: NEW_PAGE.auto_slug,
    status: 'draft',
    seo_title: NEW_PAGE.auto_seo_title,
    seo_description: NEW_PAGE.auto_seo_description,
    canonical_url: `https://www.koott.in/event-details/${NEW_PAGE.auto_slug}`,
    cms_data: {},
  }]);

  // Cancel goes back to Marketing's list.
  await page.goto('/marketing/events-cms/create');
  await expect(page.getByText('New event page', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).or(page.getByRole('link', { name: 'Cancel', exact: true })).click();
  await expect(page).toHaveURL(/\/marketing\/events-cms$/);
});

test('a blank slug sends nothing', async ({ browser }, testInfo) => {
  tab = await open(browser, testInfo, 'admin');
  const { page, requests } = tab;
  tab.setApi({ ...LIST_API, 'POST /event-pages/admin': { id: 'ep-new' } });
  await page.goto('/admin/events-cms/create');
  await expect(page.getByText('New event page', { exact: true })).toBeVisible();

  // Empty: the browser's required check stops the form at the slug.
  await page.getByRole('button', { name: 'Create & edit content', exact: true }).click();
  expect(await field(page, 'URL slug').evaluate((el) => el.validity.valueMissing)).toBe(true);
  // Spaces pass the browser's check; the page's own check names what it needs.
  await field(page, 'URL slug').fill('   ');
  await page.getByRole('button', { name: 'Create & edit content', exact: true }).click();
  await expect(page.getByText('Please enter an event title or slug.', { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/events-cms\/create$/);
  expect(sent(requests, 'POST', '/event-pages/admin')).toEqual([]);
});

test('the richest event page saved without a change sends back what it loaded', async ({ browser }, testInfo) => {
  tab = await open(browser, testInfo, 'admin');
  const { page, requests } = tab;
  tab.setApi({ ...LIST_API, [`GET /event-pages/admin/${RICH.id}`]: RICH, [`PUT /event-pages/admin/${RICH.id}`]: RICH });
  await page.goto(`/admin/events-cms/${RICH.id}/edit`);
  await expect(page.getByText('Event page builder', { exact: true })).toBeVisible();
  await expect(page.getByText(`/event-details/${RICH.slug}`, { exact: true })).toBeVisible();

  // What it shows: every field as loaded.
  expect(await shown(page, 'Status')).toBe('Published');
  await expect(field(page, 'Canonical URL')).toHaveValue(RICH.canonical_url);
  await expect(field(page, 'SEO title')).toHaveValue(RICH.seo_title);
  await expect(field(page, 'SEO description')).toHaveValue(RICH.seo_description);
  await expect(field(page, 'Event Poster')).toHaveValue(CMS.posterUrl);
  await expect(field(page, 'Hero Background Image (Optional)')).toHaveValue(CMS.heroImageUrl);
  await expect(field(page, 'Topic')).toHaveValue(CMS.topic);
  await expect(field(page, 'Speaker')).toHaveValue(CMS.speaker);
  await expect(field(page, 'Date')).toHaveValue(CMS.date);
  await expect(field(page, 'Time')).toHaveValue(CMS.time);
  expect(await shown(page, 'Method')).toBe(CMS.method);
  await expect(field(page, 'Register event slug (API)')).toHaveValue(CMS.registerEventSlug);
  expect(await shown(page, 'Event Mode')).toBe('Hybrid');
  await expect(field(page, 'Event Location (for Offline/Hybrid)')).toHaveValue(CMS.eventLocation);
  await expect(field(page, 'Session join link (Google Meet, Zoom, etc.) — required when published')).toHaveValue(CMS.sessionJoinUrl);
  for (const m of CMS.materials) {
    await expect(page.getByRole('link', { name: m.name, exact: true })).toHaveAttribute('href', m.url);
  }
  await expect(field(page, 'Custom Certificate Template (Optional)')).toHaveValue(CMS.certificateTemplateUrl);
  await expect(field(page, 'Custom Certificate Paragraph (Optional)')).toHaveValue(CMS.certificateText);
  await expect(page.getByRole('link', { name: 'View live' })).toHaveAttribute('href', `/event-details/${RICH.slug}`);

  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByText(`Saved successfully for event: ${RICH.slug}`)).toBeVisible();
  expect(sent(requests, 'GET', `/event-pages/admin/${RICH.id}`).length).toBeGreaterThanOrEqual(1);
  const puts = sent(requests, 'PUT', `/event-pages/admin/${RICH.id}`);
  expect(puts).toHaveLength(1);
  const { cms_data: cmsSent, ...rowSent } = puts[0].body;
  const { cms_data: cmsLoaded, ...rowLoaded } = saved(RICH);
  expect(rowSent).toEqual(rowLoaded);
  // cms_data key by key, then whole.
  expect(Object.keys(cmsSent).sort()).toEqual(Object.keys(cmsLoaded).sort());
  for (const k of Object.keys(cmsLoaded)) expect(cmsSent[k], `cms_data.${k}`).toEqual(cmsLoaded[k]);
  expect(cmsSent).toEqual(cmsLoaded);

  // The way back is the admin's list.
  await page.getByRole('button', { name: '← Back to list' }).or(page.getByRole('link', { name: /Back to list/ })).first().click();
  await expect(page).toHaveURL(/\/admin\/events-cms$/);
});

test('Marketing: every field kind changed is sent as changed', async ({ browser }, testInfo) => {
  tab = await open(browser, testInfo, 'marketing');
  const { page, requests } = tab;
  tab.setApi({
    ...LIST_API,
    [`GET /event-pages/admin/${RICH.id}`]: RICH,
    [`PUT /event-pages/admin/${RICH.id}`]: RICH,
    'POST /admin/upload/image': { url: EDIT.poster_uploaded_url },
    'POST /admin/upload/document': { url: EDIT.material_uploaded.url, filename: EDIT.material_uploaded.name },
  });
  await page.goto(`/marketing/events-cms/${RICH.id}/edit`);
  await expect(page.getByText('Event page builder', { exact: true })).toBeVisible();
  await expect(field(page, 'Topic')).toHaveValue(CMS.topic);

  await choose(page, 'Status', EDIT.status_label);
  await field(page, 'Canonical URL').fill(EDIT.canonical_url);
  await field(page, 'SEO title').fill(EDIT.seo_title);
  await field(page, 'SEO description').fill(EDIT.seo_description);

  // The poster by upload: the uploaded file's address fills the field.
  await fileAfter(labelOf(page, 'Event Poster')).setInputFiles(file('poster.webp', 'image/webp'));
  await expect(field(page, 'Event Poster')).toHaveValue(EDIT.poster_uploaded_url);
  await field(page, 'Hero Background Image (Optional)').fill(EDIT.hero_image_url);
  await field(page, 'Topic').fill(EDIT.topic);
  await field(page, 'Speaker').fill(EDIT.speaker);
  await field(page, 'Date').fill(EDIT.date);
  await field(page, 'Time').fill(EDIT.time);
  await choose(page, 'Method', EDIT.method);

  await field(page, 'Register event slug (API)').fill(EDIT.register_event_slug);
  await choose(page, 'Event Mode', EDIT.event_mode_label);
  await field(page, 'Event Location (for Offline/Hybrid)').fill(EDIT.event_location);
  await field(page, 'Session join link (Google Meet, Zoom, etc.) — required when published').fill(EDIT.session_join_url);

  // Materials: one removed, one added by upload (its name is the upload's file name).
  await page.getByRole('link', { name: EDIT.material_removed, exact: true }).locator('xpath=following::button[1]').click();
  await expect(page.getByRole('link', { name: EDIT.material_removed, exact: true })).toHaveCount(0);
  await fileAfter(page.getByRole('heading', { name: 'Event Materials' })).setInputFiles(file('handout.pdf', 'application/pdf'));
  await expect(page.getByRole('link', { name: EDIT.material_uploaded.name, exact: true })).toHaveAttribute('href', EDIT.material_uploaded.url);

  await field(page, 'Custom Certificate Template (Optional)').fill(EDIT.certificate_template_url);
  await field(page, 'Custom Certificate Paragraph (Optional)').fill(EDIT.certificate_text);

  // Online hides the location field; what was typed stays in the page's data.
  await choose(page, 'Event Mode', 'Online');
  await expect(labelOf(page, 'Event Location (for Offline/Hybrid)')).toHaveCount(0);
  await choose(page, 'Event Mode', EDIT.event_mode_label);
  await expect(field(page, 'Event Location (for Offline/Hybrid)')).toHaveValue(EDIT.event_location);

  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByText(`Saved successfully for event: ${RICH.slug}`)).toBeVisible();
  expect(sent(requests, 'POST', '/admin/upload/image')).toHaveLength(1);
  expect(sent(requests, 'POST', '/admin/upload/document')).toHaveLength(1);
  const puts = sent(requests, 'PUT', `/event-pages/admin/${RICH.id}`);
  expect(puts).toHaveLength(1);
  const expected = {
    status: EDIT.status,
    seo_title: EDIT.seo_title,
    seo_description: EDIT.seo_description,
    // An emptied canonical URL goes as null.
    canonical_url: null,
    cms_data: {
      ...CMS,
      posterUrl: EDIT.poster_uploaded_url,
      heroImageUrl: EDIT.hero_image_url,
      topic: EDIT.topic,
      speaker: EDIT.speaker,
      date: EDIT.date,
      time: EDIT.time,
      method: EDIT.method,
      registerEventSlug: EDIT.register_event_slug,
      eventMode: EDIT.event_mode,
      eventLocation: EDIT.event_location,
      sessionJoinUrl: EDIT.session_join_url,
      materials: [CMS.materials.find((m) => m.name !== EDIT.material_removed), EDIT.material_uploaded],
      certificateTemplateUrl: EDIT.certificate_template_url,
      certificateText: EDIT.certificate_text,
    },
  };
  const { cms_data: cmsSent, ...rowSent } = puts[0].body;
  const { cms_data: cmsWanted, ...rowWanted } = expected;
  expect(rowSent).toEqual(rowWanted);
  for (const k of Object.keys(cmsWanted)) expect(cmsSent[k], `cms_data.${k}`).toEqual(cmsWanted[k]);
  expect(cmsSent).toEqual(cmsWanted);

  // The way back is Marketing's list.
  await page.getByRole('button', { name: '← Back to list' }).or(page.getByRole('link', { name: /Back to list/ })).first().click();
  await expect(page).toHaveURL(/\/marketing\/events-cms$/);
});

test('a refused save shows koott-b\'s message; a page that will not load offers the way back', async ({ browser }, testInfo) => {
  tab = await open(browser, testInfo, 'admin');
  const { page, requests } = tab;
  const refusal = 'An event page with this slug already exists';
  tab.setApi({
    ...LIST_API,
    [`GET /event-pages/admin/${RICH.id}`]: RICH,
    [`PUT /event-pages/admin/${RICH.id}`]: ({ raw }) => raw(409, { success: false, message: refusal }),
    'GET /event-pages/admin/ep-missing': ({ raw }) => raw(404, { success: false, message: 'Event page not found' }),
  });
  await page.goto(`/admin/events-cms/${RICH.id}/edit`);
  await expect(page.getByText('Event page builder', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByText(refusal).first()).toBeVisible();
  await expect(page.getByText(/Saved successfully for event/)).toHaveCount(0);
  expect(sent(requests, 'PUT', `/event-pages/admin/${RICH.id}`)).toHaveLength(1);

  await page.goto('/admin/events-cms/ep-missing/edit');
  const back = page.getByRole('button', { name: 'Back to list', exact: true }).or(page.getByRole('link', { name: 'Back to list', exact: true }));
  await expect(back).toBeVisible();
  await expect(page.getByText('Event page builder', { exact: true })).toHaveCount(0);
  await back.click();
  await expect(page).toHaveURL(/\/admin\/events-cms$/);
});
