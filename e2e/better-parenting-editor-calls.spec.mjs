// Story 16.3 (16.3c Better Parenting), requirement 2: what the Better Parenting
// page builder saves is unchanged. Written and passed against today's pages
// (BetterParentingPageBuilder at /admin/better-parenting/create and
// /admin/better-parenting/edit/[id]) before the builder moved onto BoardUI
// parts, then passed on the rebuilt one.
//
// - A new page with every field kind filled (e2e/support/fixtures/editors/betterParenting.json
//   `create`): the basic settings, each section editor's text and long text,
//   six image uploads, list rows added and removed, the selects, the SEO
//   fields, both toggles off, the therapists heading from the preview:
//   POST /better-parenting/admin, byte for byte (keys in the order sent).
// - The richest page (fixture `record`) opened, its editors showing what was
//   loaded, and saved without a change: the PUT body is its form fields, byte
//   for byte.
// - The checks before a save (no hero title, no slug on a new page) send nothing;
//   Cancel goes back to the list; the preview is the public ServicePage with the
//   draft, and a click on a section opens its editor.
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
const { create: NEW_PAGE, record: RICH } = JSON.parse(readFileSync(new URL('./support/fixtures/editors/betterParenting.json', import.meta.url), 'utf8'));

/** The fields an edit sends, in the order the builder sends them (the slug stays out). */
const EDIT_FIELDS = [
  'status', 'menu_order', 'seo_title', 'seo_description', 'seo_keywords', 'og_title', 'og_description', 'og_image', 'canonical_url',
  'robots', 'schema_enabled', 'schema_service_type', 'hero_title', 'hero_subtext', 'hero_cta_text', 'hero_image_url', 'benefits_title',
  'benefits', 'benefits_image_url', 'types_title', 'types', 'right_image_url', 'mobile_image_url', 'faqs', 'condition_boxes',
  'therapists_heading', 'info_cards', 'videos', 'reviews', 'videos_heading', 'videos_subheading', 'videos_featured_index',
  'reviews_heading', 'blog_teaser_enabled', 'blog_teaser_tag',
];
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]));
const sent = (requests, method, path) => requests.filter((r) => r.method === method && r.path === path);
const writes = (requests) => requests.filter((r) => r.method !== 'GET');
const LIST = '/admin/better-parenting';

function api(uploads = []) {
  return {
    'GET /better-parenting/admin': { pages: [], pagination: { page: 1, limit: 200, total: 0 } },
    'GET /public/psychologists': { psychologists: THERAPISTS.slice(0, 3) },
    'POST /better-parenting/admin': { id: 'bp-new' },
    'POST /counselling/admin/upload-image': uploadAnswers(uploads),
    [`GET /better-parenting/admin/${RICH.id}`]: RICH,
    [`PUT /better-parenting/admin/${RICH.id}`]: RICH,
  };
}

/** A tab signed in as admin, the intro already seen; dialogs accepted and kept. */
async function open(browser, testInfo, uploads) {
  const t = await openAs(browser, testInfo, 'admin');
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

let tab;
test.afterEach(async () => {
  await tab?.close();
  tab = null;
});

test('a new page with every field filled sends each field as before', async ({ browser }, testInfo) => {
  tab = await open(browser, testInfo, NEW_PAGE.uploads);
  const { page, requests } = tab;
  const U = NEW_PAGE.uploads;
  await page.goto(`${LIST}/create`);
  await ready(page);

  // Basic settings.
  const basic = heading(page, 'Basic Settings');
  await fieldAfter(basic, 'Slug').fill(NEW_PAGE.slug_typed);
  await choose(page, fieldAfter(basic, 'Status'), NEW_PAGE.status_label);
  await fieldAfter(basic, 'Menu Order').fill(String(NEW_PAGE.menu_order));

  // Hero.
  let s = await openSection(page, 'Hero Section', 'Edit Hero Section');
  await fieldAfter(s, 'Hero Title').fill(NEW_PAGE.hero_title);
  await fieldAfter(s, 'Hero Subtext').fill(NEW_PAGE.hero_subtext);
  await upload(page, s, 'Hero Image', 'hero.png', U[0]);
  await expect(page.locator('main#admin-main [data-section="hero"] h1')).toHaveText(NEW_PAGE.hero_title);
  await closeSection(page);

  // Benefits: title, image, three rows, the second removed.
  s = await openSection(page, 'Benefits', 'Edit Benefits');
  await fieldAfter(s, 'Section Title').fill(NEW_PAGE.benefits_title);
  await upload(page, s, 'Benefits Section Image', 'benefits.png', U[1]);
  await addRows(page, s, 'Add Benefit', 'Benefit', NEW_PAGE.benefits, [['Title', 'title'], ['Icon URL', 'iconUrl'], ['Description', 'description']]);
  await buttonAfter(heading(page, 'Benefit 2'), 'Remove').click();
  await expect(heading(page, 'Benefit 3')).toHaveCount(0);
  await expect(fieldAfter(heading(page, 'Benefit 2'), 'Title')).toHaveValue(NEW_PAGE.benefits[2].title);
  await closeSection(page);

  // Therapy types ("Edit Sections"): title, image, two rows, the first removed.
  s = await openSection(page, 'Therapy Types', 'Edit Sections');
  await fieldAfter(s, 'Section Title').fill(NEW_PAGE.types_title);
  await upload(page, s, 'Types Section Image', 'types.png', U[2]);
  await addRows(page, s, 'Add Item', 'Item', NEW_PAGE.types, [['Title', 'title'], ['Description', 'description']]);
  await buttonAfter(heading(page, 'Item 1'), 'Remove').click();
  await expect(fieldAfter(heading(page, 'Item 1'), 'Title')).toHaveValue(NEW_PAGE.types[1].title);
  await closeSection(page);

  // Condition boxes: the first box rewritten, the other two as they come.
  s = await openSection(page, 'Condition Boxes', 'Edit Condition Boxes');
  const box = heading(page, 'Box 1');
  await expect(fieldAfter(box, 'Title')).toHaveValue('ADHD');
  await fieldAfter(box, 'Title').fill(NEW_PAGE.condition_box.title);
  await fieldAfter(box, 'Description').fill(NEW_PAGE.condition_box.description);
  await fieldAfter(box, 'Link URL').fill(NEW_PAGE.condition_box.link);
  await closeSection(page);

  // FAQs: three, the second removed.
  s = await openSection(page, 'FAQs', 'Edit FAQs');
  await addRows(page, s, 'Add FAQ', 'FAQ', NEW_PAGE.faqs, [['Question', 'question'], ['Answer', 'answer']]);
  await buttonAfter(heading(page, 'FAQ 2'), 'Remove').click();
  await expect(fieldAfter(heading(page, 'FAQ 2'), 'Question')).toHaveValue(NEW_PAGE.faqs[2].question);
  await closeSection(page);

  // Images: the mobile image (the other two show what the sections uploaded).
  s = await openSection(page, 'Images', 'Edit Images');
  await expect(page.locator('main#admin-main').getByText(`Current URL: ${U[1]}`, { exact: true })).toBeVisible();
  await upload(page, s, 'Mobile Image', 'mobile.png', U[3]);
  await closeSection(page);

  // Video reviews: headings, the featured position, three videos (a position, a thumbnail), the third removed.
  s = await openSection(page, 'Video Reviews', 'Video Reviews');
  await fieldAfter(s, 'Section Heading').fill(NEW_PAGE.videos_heading);
  await fieldAfter(s, 'Section Subheading').fill(NEW_PAGE.videos_subheading);
  expect(await shown(fieldAfter(s, 'Featured Position (0-4)'))).toBe('2');
  await choose(page, fieldAfter(s, 'Featured Position (0-4)'), NEW_PAGE.videos_featured_index);
  await addRows(page, s, 'Add Video', 'Video', NEW_PAGE.videos, [['Title', 'title'], ['Video URL', 'url']]);
  await upload(page, heading(page, 'Video 1'), 'Thumbnail Image', 'thumb.png', U[4]);
  expect(await shown(fieldAfter(heading(page, 'Video 1'), 'Position (0-4)'))).toBe('Auto');
  await choose(page, fieldAfter(heading(page, 'Video 1'), 'Position (0-4)'), NEW_PAGE.videos[0].position);
  await buttonAfter(heading(page, 'Video 3'), 'Remove').click();
  await expect(heading(page, 'Video 3')).toHaveCount(0);
  await closeSection(page);

  // Text reviews: heading, two reviews (one avatar), the second removed.
  s = await openSection(page, 'Text Reviews', 'Text Reviews');
  await fieldAfter(s, 'Section Heading').fill(NEW_PAGE.reviews_heading);
  await addRows(page, s, 'Add Review', 'Review', NEW_PAGE.reviews, [['Author', 'author'], ['Text', 'text']]);
  await upload(page, heading(page, 'Review 1'), 'Avatar Image', 'avatar.png', U[5]);
  await buttonAfter(heading(page, 'Review 2'), 'Remove').click();
  await expect(heading(page, 'Review 2')).toHaveCount(0);
  await closeSection(page);

  // Info cards: one card with every field.
  s = await openSection(page, 'Info Cards', 'Edit Info Cards');
  await s.locator('xpath=following::button[normalize-space()="Add Card"][1]').click();
  const card = heading(page, 'Card 1');
  await expect(card).toBeVisible();
  await fieldAfter(card, 'Title').fill(NEW_PAGE.info_card.title);
  await fieldAfter(card, 'Description').fill(NEW_PAGE.info_card.description);
  await choose(page, fieldAfter(card, 'Icon'), NEW_PAGE.info_card.icon);
  await choose(page, fieldAfter(card, 'Icon Color'), NEW_PAGE.info_card.iconColor);
  await fieldAfter(card, 'CTA').fill(NEW_PAGE.info_card.cta);
  await fieldAfter(card, 'CTA Link (URL)').fill(NEW_PAGE.info_card.ctaLink);
  await closeSection(page);

  // The therapists heading: only from the preview (a click on that section).
  await page.locator('main#admin-main [data-section="therapists"] :is(h2, h3)').first().click();
  s = heading(page, 'Edit Therapists Section Heading');
  await expect(s).toBeVisible();
  await fieldAfter(s, 'Heading').fill(NEW_PAGE.therapists_heading);
  await closeSection(page);

  // SEO, social, schema, blog teaser.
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
  await page.locator('main#admin-main').getByText('Enable Medical Service Schema', { exact: true }).click();
  await expect(schema).not.toBeChecked();
  await fieldAfter(s, 'Service Type').fill(NEW_PAGE.schema_service_type);
  const teaser = page.getByRole('checkbox', { name: 'Show Blog Teaser' });
  await expect(teaser).toBeChecked();
  await page.locator('main#admin-main').getByText('Show Blog Teaser', { exact: true }).click();
  await expect(teaser).not.toBeChecked();
  await fieldAfter(s, 'Filter by Tag (optional)').fill(NEW_PAGE.blog_teaser_tag);

  await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${LIST}$`));
  expect(sent(requests, 'POST', '/counselling/admin/upload-image')).toHaveLength(U.length);
  const posts = sent(requests, 'POST', '/better-parenting/admin');
  expect(posts).toHaveLength(1);
  expect(JSON.stringify(posts[0].body)).toBe(JSON.stringify(NEW_PAGE.body));
  expect(tab.dialogs).toEqual([]);
});

test('no hero title, or no slug on a new page, sends nothing', async ({ browser }, testInfo) => {
  tab = await open(browser, testInfo);
  const { page, requests, dialogs } = tab;
  await page.goto(`${LIST}/create`);
  await ready(page);
  await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
  await expectMessage(page, dialogs, 'Please fill Hero Title before saving.');
  const s = await openSection(page, 'Hero Section', 'Edit Hero Section');
  await fieldAfter(s, 'Hero Title').fill('A title');
  await closeSection(page);
  await fieldAfter(heading(page, 'Basic Settings'), 'Slug').fill('  ?? ');
  await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
  await expectMessage(page, dialogs, 'Please fill Slug before saving.');
  await expect(page).toHaveURL(new RegExp(`${LIST}/create$`));
  expect(writes(requests)).toEqual([]);

  // Cancel goes back to the list, sending nothing.
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${LIST}$`));
  expect(writes(requests)).toEqual([]);
});

test('the richest page saved without a change sends back what it loaded', async ({ browser }, testInfo) => {
  tab = await open(browser, testInfo);
  const { page, requests } = tab;
  await page.goto(`${LIST}/edit/${RICH.id}`);
  await ready(page, RICH.hero_title);

  // The editors show what was loaded.
  const basic = heading(page, 'Basic Settings');
  await expect(fieldAfter(basic, 'Slug')).toHaveValue(RICH.slug);
  expect(await shown(fieldAfter(basic, 'Status'))).toBe('Published');
  await expect(fieldAfter(basic, 'Menu Order')).toHaveValue(String(RICH.menu_order));
  let s = await openSection(page, 'Hero Section', 'Edit Hero Section');
  await expect(fieldAfter(s, 'Hero Title')).toHaveValue(RICH.hero_title);
  await expect(page.locator('main#admin-main').getByText(`Current URL: ${RICH.hero_image_url}`, { exact: true })).toBeVisible();
  await closeSection(page);
  s = await openSection(page, 'FAQs', 'Edit FAQs');
  await expect(fieldAfter(heading(page, 'FAQ 2'), 'Answer')).toHaveValue(RICH.faqs[1].answer);
  await closeSection(page);
  s = await openSection(page, 'Video Reviews', 'Video Reviews');
  expect(await shown(fieldAfter(s, 'Featured Position (0-4)'))).toBe('0');
  expect(await shown(fieldAfter(heading(page, 'Video 1'), 'Position (0-4)'))).toBe('2');
  await closeSection(page);
  s = await openSection(page, 'Info Cards', 'Edit Info Cards');
  expect(await shown(fieldAfter(heading(page, 'Card 2'), 'Icon Color'))).toBe('Blue');
  await closeSection(page);
  s = await openSection(page, 'SEO Settings', 'SEO Settings');
  await expect(fieldAfter(s, 'Page Title (Meta Title)')).toHaveValue(RICH.seo_title);
  expect(await shown(fieldAfter(s, 'Robots Meta Tag'))).toBe('Index, Nofollow (Index, but don\'t follow links)');
  await expect(page.getByRole('checkbox', { name: 'Enable Medical Service Schema' })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Show Blog Teaser' })).not.toBeChecked();
  await expect(fieldAfter(s, 'Filter by Tag (optional)')).toHaveValue(RICH.blog_teaser_tag);

  await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${LIST}$`));
  expect(sent(requests, 'GET', `/better-parenting/admin/${RICH.id}`).length).toBeGreaterThanOrEqual(1);
  const puts = sent(requests, 'PUT', `/better-parenting/admin/${RICH.id}`);
  expect(puts).toHaveLength(1);
  expect(JSON.stringify(puts[0].body)).toBe(JSON.stringify(pick(RICH, EDIT_FIELDS)));
});

test('the preview is the public page with the draft; a click on a section opens its editor', async ({ browser }, testInfo) => {
  tab = await open(browser, testInfo);
  const { page, requests } = tab;
  await page.goto(`${LIST}/edit/${RICH.id}`);
  await ready(page, RICH.hero_title);
  const main = page.locator('main#admin-main');
  await expect(main.locator('[data-k-skin="dec12"]')).toHaveCount(1);
  const drawn = await main.locator('[data-section]').evaluateAll((ns) => ns.map((n) => n.dataset.section));
  expect(drawn).toEqual(expect.arrayContaining(['hero', 'therapists', 'text', 'reviews', 'faq']));
  await expect(main.locator('[data-section="faq"]').getByText(RICH.faqs[0].question)).toBeVisible();
  // A draft change shows at once.
  const s = await openSection(page, 'Hero Section', 'Edit Hero Section');
  await fieldAfter(s, 'Hero Title').fill('A new title');
  await expect(main.locator('[data-section="hero"] h1')).toHaveText('A new title');
  await closeSection(page);
  await main.locator('[data-section="faq"] :is(h2, h3)').first().click();
  await expect(heading(page, 'Edit FAQs')).toBeVisible();
  expect(writes(requests)).toEqual([]);
});
