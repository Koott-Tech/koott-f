// Story 16.3 (16.3c Assessments), requirement 2: what the Assessment page
// builder saves is unchanged. Written and passed against today's pages
// (AssessmentsPageBuilder at /admin/assessments/create and
// /admin/assessments/edit/[id], which /marketing re-exports) before the
// builder moved onto BoardUI parts, then passed on the rebuilt one.
//
// - A new page with every field kind filled (e2e/support/fixtures/editors/assessments.json
//   `create`): the basic settings, the hero and its bullets, two doctors (one
//   swapped) and cash payment, each section editor's text and long text, seven
//   image uploads, list rows added and removed, the default info cards
//   edited, the selects, the SEO fields, the schema toggle off, the therapists
//   heading from the preview: POST /assessments/admin, byte for byte.
// - The richest page (fixture `record`) opened, its editors showing what was
//   loaded, and saved without a change: the PUT body is its form fields, byte
//   for byte.
// - Marketing's new page and edit: the same calls, and the way back is
//   /marketing/assessments.
// - The checks before a save (no hero title, no slug on a new page) send
//   nothing; the preview is the public ServicePage with the draft.
//
// Fields are found by the words on screen (e2e/support/builderFields.mjs), so
// the test reads the same on both pages.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { openAs } from './support/smoke.mjs';
import { THERAPISTS } from './support/mock/fixtures/therapists.mjs';
import {
  buttonAfter, choose, closeSection, expectMessage, fieldAfter, heading, openSection, shown, upload, uploadAnswers, watchDialogs,
} from './support/builderFields.mjs';

const WHATS_NEW_VERSION = readFileSync(new URL('../src/components/admin/tour/tours.js', import.meta.url), 'utf8')
  .match(/WHATS_NEW_VERSION = '([^']+)'/)[1];
const { create: NEW_PAGE, record: RICH, marketing: MKT } = JSON.parse(readFileSync(new URL('./support/fixtures/editors/assessments.json', import.meta.url), 'utf8'));

/** The fields an edit sends, in the order the builder loads them (the slug stays out). */
const EDIT_FIELDS = [
  'status', 'category', 'menu_order', 'seo_title', 'seo_description', 'seo_keywords', 'og_title', 'og_description', 'og_image',
  'canonical_url', 'robots', 'schema_enabled', 'schema_service_type', 'hero_title', 'hero_subtext', 'hero_cta_text', 'hero_image_url',
  'hero_point_1', 'hero_point_2', 'hero_point_3', 'therapists_heading', 'benefits', 'types', 'types_title', 'faqs', 'benefits_title',
  'benefits_image_url', 'right_image_url', 'left_image_url', 'mobile_image_url', 'condition_boxes', 'info_cards', 'videos', 'reviews',
  'assigned_doctor_ids', 'allow_cash_payment',
];
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]));
const sent = (requests, method, path) => requests.filter((r) => r.method === method && r.path === path);
const writes = (requests) => requests.filter((r) => r.method !== 'GET');

function api(uploads = []) {
  return {
    'GET /assessments/admin': { assessments: [], pagination: { page: 1, limit: 200, total: 0 } },
    'GET /public/psychologists': { psychologists: THERAPISTS.slice(0, 3) },
    'POST /assessments/admin': { id: 'as-new' },
    'POST /counselling/admin/upload-image': uploadAnswers(uploads),
    [`GET /assessments/admin/${RICH.id}`]: RICH,
    [`PUT /assessments/admin/${RICH.id}`]: RICH,
  };
}

/** A tab signed in as `role`, the intro already seen; dialogs accepted and kept. */
async function open(browser, testInfo, role = 'admin', uploads = []) {
  const t = await openAs(browser, testInfo, role);
  await t.page.addInitScript((v) => localStorage.setItem('koott.admin.whatsNew.intro', v), WHATS_NEW_VERSION);
  t.setApi(api(uploads));
  t.dialogs = watchDialogs(t.page);
  return t;
}

/** The builder is in: its panel's Basic Settings and the preview's hero. */
async function ready(page, title) {
  await expect(heading(page, 'Basic Settings')).toBeVisible();
  if (title) await expect(page.locator('main#admin-main [data-section="hero"] h1')).toHaveText(title);
}

/** Add `rows` to a list (its add button `add`), each row's fields filled by label; row headings are `${row} n`. */
async function addRows(page, section, add, row, rows, fields) {
  for (const [i, values] of rows.entries()) {
    await buttonAfter(section, add).click();
    const anchor = heading(page, `${row} ${i + 1}`);
    await expect(anchor).toBeVisible();
    for (const [label, key] of fields) if (values[key] !== undefined) await fieldAfter(anchor, label).fill(values[key]);
  }
}

/** A doctor's checkbox in the Assigned Doctors editor (named by the doctor, then their specialties). */
const doctor = (page, name) => page.getByRole('checkbox', { name: new RegExp(`^\\s*${name}`) });

let tab;
test.afterEach(async () => {
  await tab?.close();
  tab = null;
});

test('a new page with every field filled sends each field as before', async ({ browser }, testInfo) => {
  tab = await open(browser, testInfo, 'admin', NEW_PAGE.uploads);
  const { page, requests } = tab;
  const U = NEW_PAGE.uploads;
  const main = page.locator('main#admin-main');
  await page.goto('/admin/assessments/create');
  await ready(page);
  await expect(main.getByText('New Assessment Page', { exact: true })).toBeVisible();

  // Basic settings.
  const basic = heading(page, 'Basic Settings');
  await fieldAfter(basic, 'Slug').fill(NEW_PAGE.slug_typed);
  await choose(page, fieldAfter(basic, 'Status'), NEW_PAGE.status_label);
  expect(await shown(fieldAfter(basic, 'Menu Category (Assessments)'))).toBe('Select Category');
  await choose(page, fieldAfter(basic, 'Menu Category (Assessments)'), NEW_PAGE.category_label);
  await fieldAfter(basic, 'Menu Order').fill(String(NEW_PAGE.menu_order));
  await expect(main.getByText(`/assessments/${NEW_PAGE.slug_typed}`, { exact: true })).toBeVisible();

  // Hero and its three bullets.
  let s = await openSection(page, 'Hero Section', 'Edit Hero Section');
  await fieldAfter(s, 'Hero Title').fill(NEW_PAGE.hero_title);
  await fieldAfter(s, 'Hero Subtext').fill(NEW_PAGE.hero_subtext);
  await fieldAfter(s, 'Hero CTA Text (e.g., "Start Child Anxiety Counselling Online Today")').fill(NEW_PAGE.hero_cta_text);
  for (const [i, point] of NEW_PAGE.hero_points.entries()) await fieldAfter(s, `Hero Bullet ${i + 1}`).fill(point);
  await upload(page, s, 'Hero Image', 'hero.png', U[0]);
  await expect(main.locator('[data-section="hero"] h1')).toHaveText(NEW_PAGE.hero_title);
  await closeSection(page);

  // Assigned doctors: two at most; the first swapped for the third. Cash payment on.
  s = await openSection(page, 'Assigned Doctors', 'Assign Doctors for Assessment Booking');
  const [m, a, l] = NEW_PAGE.doctors;
  await main.getByText(m, { exact: true }).first().click();
  await main.getByText(a, { exact: true }).first().click();
  await expect(doctor(page, m)).toBeChecked();
  await expect(doctor(page, a)).toBeChecked();
  await expect(doctor(page, l)).toBeDisabled();
  await expect(main.getByText('Maximum 2 doctors selected. Uncheck one to select another.', { exact: true })).toBeVisible();
  await expect(main.getByText('Selected: 2 of 2 doctors', { exact: true })).toBeVisible();
  await main.getByText(m, { exact: true }).first().click();
  await expect(doctor(page, m)).not.toBeChecked();
  await main.getByText(l, { exact: true }).first().click();
  await expect(doctor(page, l)).toBeChecked();
  await expect(page.getByRole('checkbox', { name: /Allow Cash Payment/ })).not.toBeChecked();
  await main.getByText('Allow Cash Payment', { exact: true }).click();
  await expect(page.getByRole('checkbox', { name: /Allow Cash Payment/ })).toBeChecked();
  await closeSection(page);

  // Benefits: title, image, two rows, the first removed.
  s = await openSection(page, 'Benefits', 'Edit Benefits');
  await fieldAfter(s, 'Section Title (e.g., "Understanding Worry and Anxiety in Kids")').fill(NEW_PAGE.benefits_title);
  await upload(page, s, 'Benefits Section Image', 'benefits.png', U[1]);
  await addRows(page, s, 'Add Benefit', 'Benefit', NEW_PAGE.benefits, [['Title', 'title'], ['Icon URL', 'iconUrl'], ['Description', 'description']]);
  await buttonAfter(heading(page, 'Benefit 1'), 'Remove').click();
  await expect(heading(page, 'Benefit 2')).toHaveCount(0);
  await expect(fieldAfter(heading(page, 'Benefit 1'), 'Title')).toHaveValue(NEW_PAGE.benefits[1].title);
  await closeSection(page);

  // Therapy types: title, image, two rows, the second removed.
  s = await openSection(page, 'Therapy Types', 'Edit Therapy Types');
  await fieldAfter(s, 'Section Title').fill(NEW_PAGE.types_title);
  await upload(page, s, 'Types Section Image', 'types.png', U[2]);
  await addRows(page, s, 'Add Type', 'Type', NEW_PAGE.types, [['Title', 'title'], ['Description', 'description']]);
  await buttonAfter(heading(page, 'Type 2'), 'Remove').click();
  await expect(heading(page, 'Type 2')).toHaveCount(0);
  await closeSection(page);

  // Condition boxes: the second box rewritten.
  s = await openSection(page, 'Condition Boxes', 'Edit Condition Boxes');
  const box = heading(page, 'Box 2');
  await expect(fieldAfter(box, 'Title')).toHaveValue('Anxiety');
  await fieldAfter(box, 'Title').fill(NEW_PAGE.condition_box.title);
  await fieldAfter(box, 'Description').fill(NEW_PAGE.condition_box.description);
  await fieldAfter(box, 'Link URL').fill(NEW_PAGE.condition_box.link);
  await closeSection(page);

  // Info cards: the three defaults (no headings, no add or remove), one field each changed.
  s = await openSection(page, 'Info Cards', 'Edit Info Cards');
  await fieldAfter(s, 'Title', 1).fill(NEW_PAGE.info_card_title);
  await fieldAfter(s, 'CTA Link (URL)', 2).fill(NEW_PAGE.info_card_link);
  expect(await shown(fieldAfter(s, 'Icon Color', 3))).toBe('Blue');
  await choose(page, fieldAfter(s, 'Icon Color', 3), NEW_PAGE.info_card_color);
  await closeSection(page);

  // FAQs: two, the first removed.
  s = await openSection(page, 'FAQs', 'Edit FAQs');
  await addRows(page, s, 'Add FAQ', 'FAQ', NEW_PAGE.faqs, [['Question', 'question'], ['Answer', 'answer']]);
  await buttonAfter(heading(page, 'FAQ 1'), 'Remove').click();
  await expect(fieldAfter(heading(page, 'FAQ 1'), 'Question')).toHaveValue(NEW_PAGE.faqs[1].question);
  await closeSection(page);

  // Images: the FAQ left image and the mobile image (the rest show what the sections uploaded).
  s = await openSection(page, 'Images', 'Edit Images');
  await expect(main.getByText(`Current URL: ${U[0]}`, { exact: true })).toBeVisible();
  await upload(page, s, 'FAQ Left Image', 'left.png', U[3]);
  await upload(page, s, 'Mobile Image', 'mobile.png', U[4]);
  await closeSection(page);

  // Video reviews: two, the first with a thumbnail and position 0, the second removed.
  s = await openSection(page, 'Video Reviews', 'Video Reviews');
  await addRows(page, s, 'Add Video', 'Video', NEW_PAGE.videos, [['Title', 'title'], ['Video URL', 'url']]);
  await upload(page, heading(page, 'Video 1'), 'Thumbnail Image', 'thumb.png', U[5]);
  await choose(page, fieldAfter(heading(page, 'Video 1'), 'Position (0-4)'), NEW_PAGE.videos[0].position);
  await buttonAfter(heading(page, 'Video 2'), 'Remove').click();
  await expect(heading(page, 'Video 2')).toHaveCount(0);
  await closeSection(page);

  // Text reviews: two (one avatar), the second removed.
  s = await openSection(page, 'Text Reviews', 'Text Reviews');
  await addRows(page, s, 'Add Review', 'Review', NEW_PAGE.reviews, [['Author', 'author'], ['Text', 'text']]);
  await upload(page, heading(page, 'Review 1'), 'Avatar Image', 'avatar.png', U[6]);
  await buttonAfter(heading(page, 'Review 2'), 'Remove').click();
  await expect(heading(page, 'Review 2')).toHaveCount(0);
  await closeSection(page);

  // The therapists heading: only from the preview (a click on that section).
  await main.locator('[data-section="therapists"] :is(h2, h3)').first().click();
  s = heading(page, 'Edit Therapists Section');
  await expect(s).toBeVisible();
  await fieldAfter(s, 'Therapists Heading (appears above doctor cards)').fill(NEW_PAGE.therapists_heading);
  await closeSection(page);

  // SEO, social, schema.
  s = await openSection(page, 'SEO Settings', 'SEO Settings');
  await fieldAfter(s, 'Page Title (Meta Title)').fill(NEW_PAGE.seo_title);
  await fieldAfter(s, 'Meta Description').fill(NEW_PAGE.seo_description);
  await fieldAfter(s, 'Focus Keywords (comma-separated)').fill(NEW_PAGE.seo_keywords);
  await fieldAfter(s, 'Social Media Title').fill(NEW_PAGE.og_title);
  await fieldAfter(s, 'Social Media Description').fill(NEW_PAGE.og_description);
  await fieldAfter(s, 'Social Media Image URL').fill(NEW_PAGE.og_image);
  await fieldAfter(s, 'Canonical URL (optional)').fill(NEW_PAGE.canonical_url);
  await choose(page, fieldAfter(s, 'Robots Meta Tag'), NEW_PAGE.robots_label);
  const schema = page.getByRole('checkbox', { name: 'Enable Medical Service Schema' });
  await expect(schema).toBeChecked();
  await main.getByText('Enable Medical Service Schema', { exact: true }).click();
  await expect(schema).not.toBeChecked();
  await fieldAfter(s, 'Service Type').fill(NEW_PAGE.schema_service_type);

  await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/assessments$/);
  expect(sent(requests, 'POST', '/counselling/admin/upload-image')).toHaveLength(U.length);
  const posts = sent(requests, 'POST', '/assessments/admin');
  expect(posts).toHaveLength(1);
  expect(JSON.stringify(posts[0].body)).toBe(JSON.stringify(NEW_PAGE.body));
  expect(tab.dialogs).toEqual([]);
});

test('no hero title, or no slug on a new page, sends nothing', async ({ browser }, testInfo) => {
  tab = await open(browser, testInfo);
  const { page, requests, dialogs } = tab;
  await page.goto('/admin/assessments/create');
  await ready(page);
  await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
  await expectMessage(page, dialogs, 'Please fill Hero Title before saving.');
  const s = await openSection(page, 'Hero Section', 'Edit Hero Section');
  await fieldAfter(s, 'Hero Title').fill('A title');
  await closeSection(page);
  await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
  await expectMessage(page, dialogs, 'Please fill Slug before saving.');
  await expect(page).toHaveURL(/\/admin\/assessments\/create$/);
  expect(writes(requests)).toEqual([]);
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/assessments$/);
  expect(writes(requests)).toEqual([]);
});

test('the richest page saved without a change sends back what it loaded', async ({ browser }, testInfo) => {
  tab = await open(browser, testInfo);
  const { page, requests } = tab;
  const main = page.locator('main#admin-main');
  await page.goto(`/admin/assessments/edit/${RICH.id}`);
  await ready(page, RICH.hero_title);
  await expect(main.getByText(`/assessments/${RICH.slug}`, { exact: true })).toBeVisible();
  await expect(main.getByText('View Live', { exact: true })).toBeVisible();

  const basic = heading(page, 'Basic Settings');
  await expect(fieldAfter(basic, 'Slug')).toHaveValue(RICH.slug);
  expect(await shown(fieldAfter(basic, 'Menu Category (Assessments)'))).toBe('Intelligence Test');
  await expect(fieldAfter(basic, 'Menu Order')).toHaveValue(String(RICH.menu_order));
  let s = await openSection(page, 'Hero Section', 'Edit Hero Section');
  await expect(fieldAfter(s, 'Hero Bullet 3')).toHaveValue(RICH.hero_point_3);
  await closeSection(page);
  s = await openSection(page, 'Assigned Doctors', 'Assign Doctors for Assessment Booking');
  await expect(doctor(page, 'Meera Nair')).toBeChecked();
  await expect(doctor(page, 'Lakshmi Pillai')).toBeChecked();
  await expect(doctor(page, 'Arjun Varma')).toBeDisabled();
  await expect(page.getByRole('checkbox', { name: /Allow Cash Payment/ })).toBeChecked();
  await closeSection(page);
  s = await openSection(page, 'Images', 'Edit Images');
  await expect(main.getByText(`Current URL: ${RICH.left_image_url}`, { exact: true })).toBeVisible();
  await closeSection(page);
  s = await openSection(page, 'Video Reviews', 'Video Reviews');
  expect(await shown(fieldAfter(heading(page, 'Video 2'), 'Position (0-4)'))).toBe('Auto');
  await closeSection(page);
  s = await openSection(page, 'SEO Settings', 'SEO Settings');
  expect(await shown(fieldAfter(s, 'Robots Meta Tag'))).toBe('No Index, Follow (Hide from search)');
  await expect(page.getByRole('checkbox', { name: 'Enable Medical Service Schema' })).not.toBeChecked();

  await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/assessments$/);
  expect(sent(requests, 'GET', `/assessments/admin/${RICH.id}`).length).toBeGreaterThanOrEqual(1);
  const puts = sent(requests, 'PUT', `/assessments/admin/${RICH.id}`);
  expect(puts).toHaveLength(1);
  expect(JSON.stringify(puts[0].body)).toBe(JSON.stringify(pick(RICH, EDIT_FIELDS)));
});

test('the preview is the public page with the draft; a click on a section opens its editor', async ({ browser }, testInfo) => {
  tab = await open(browser, testInfo);
  const { page, requests } = tab;
  const main = page.locator('main#admin-main');
  await page.goto(`/admin/assessments/edit/${RICH.id}`);
  await ready(page, RICH.hero_title);
  await expect(main.locator('[data-k-skin="dec12"]')).toHaveCount(1);
  const drawn = await main.locator('[data-section]').evaluateAll((ns) => ns.map((n) => n.dataset.section));
  expect(drawn).toEqual(expect.arrayContaining(['hero', 'therapists', 'text', 'reviews', 'faq']));
  await expect(main.locator('[data-section="faq"]').getByText(RICH.faqs[0].question)).toBeVisible();
  const s = await openSection(page, 'Hero Section', 'Edit Hero Section');
  await fieldAfter(s, 'Hero Title').fill('A new title');
  await expect(main.locator('[data-section="hero"] h1')).toHaveText('A new title');
  await closeSection(page);
  await main.locator('[data-section="faq"] :is(h2, h3)').first().click();
  await expect(heading(page, 'Edit FAQs')).toBeVisible();
  expect(writes(requests)).toEqual([]);
});

test('Marketing: a new page and an edit send the same calls and go back to /marketing/assessments', async ({ browser }, testInfo) => {
  tab = await open(browser, testInfo, 'marketing');
  const { page, requests } = tab;

  await page.goto('/marketing/assessments/create');
  await ready(page);
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page).toHaveURL(/\/marketing\/assessments$/);

  await page.goto('/marketing/assessments/create');
  await ready(page);
  await fieldAfter(heading(page, 'Basic Settings'), 'Slug').fill(MKT.slug_typed);
  const s = await openSection(page, 'Hero Section', 'Edit Hero Section');
  await fieldAfter(s, 'Hero Title').fill(MKT.hero_title);
  await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
  await expect(page).toHaveURL(/\/marketing\/assessments$/);
  const posts = sent(requests, 'POST', '/assessments/admin');
  expect(posts).toHaveLength(1);
  expect(JSON.stringify(posts[0].body)).toBe(JSON.stringify(MKT.body));

  await page.goto(`/marketing/assessments/edit/${RICH.id}`);
  await ready(page, RICH.hero_title);
  const hero = await openSection(page, 'Hero Section', 'Edit Hero Section');
  await fieldAfter(hero, 'Hero Title').fill(MKT.edit_title);
  await closeSection(page);
  await choose(page, fieldAfter(heading(page, 'Basic Settings'), 'Status'), 'Draft');
  await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
  await expect(page).toHaveURL(/\/marketing\/assessments$/);
  const puts = sent(requests, 'PUT', `/assessments/admin/${RICH.id}`);
  expect(puts).toHaveLength(1);
  expect(JSON.stringify(puts[0].body)).toBe(JSON.stringify({ ...pick(RICH, EDIT_FIELDS), status: 'draft', hero_title: MKT.edit_title }));
});
