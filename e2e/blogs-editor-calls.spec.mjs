// Story 16.3 (16.3b Blogs), requirement 2: what the blog editor saves is
// unchanged. Written and passed against today's pages (BlogEditor at
// /admin/blogs/new and /admin/blogs/[id]/edit, which /marketing re-exports,
// with only H153's fix so its settings open) before the editor moved onto
// BoardUI parts, then passed unchanged on the rebuilt editor.
//
// - A new post with every field kind filled (e2e/support/fixtures/editors/blogs.json
//   `create`): POST /blogs/admin, byte for byte (keys in the order sent).
// - The richest post (fixture `record`) opened, its settings and SEO opened,
//   and saved without a change: the PUT body is what was loaded, byte for byte
//   (structured_content, 6.2's styled blocks, untouched).
// - Marketing's new and edit: the same calls, and the way back is /marketing/blogs.
// - The check before a save (no title sends nothing), and the preview.
//
// Fields are found by the words on screen (a field by its label or
// placeholder, a button by its name), so the test reads the same on both pages.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { openAs } from './support/smoke.mjs';

const WHATS_NEW_VERSION = readFileSync(new URL('../src/components/admin/tour/tours.js', import.meta.url), 'utf8')
  .match(/WHATS_NEW_VERSION = '([^']+)'/)[1];
const { create: NEW_POST, record: RICH } = JSON.parse(readFileSync(new URL('./support/fixtures/editors/blogs.json', import.meta.url), 'utf8'));
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

/** The fields an edit sends, in the order the editor sends them. */
const EDIT_FIELDS = [
  'title', 'excerpt', 'content', 'structured_content', 'content_images', 'featured_image_url', 'author_name', 'status',
  'tags', 'categories', 'meta_keywords', 'read_time_minutes', 'slug', 'seo_title', 'seo_description', 'focus_keyword', 'canonical_url',
];
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]));
const sent = (requests, method, path) => requests.filter((r) => r.method === method && r.path === path);
const API = {
  'GET /blogs/admin': { blogs: [], pagination: { page: 1, limit: 200, total: 0 } },
  'POST /blogs/admin': { id: 'bl-new' },
  'POST /blogs/admin/upload-image': { imageUrl: NEW_POST.featured_image_url },
  [`GET /blogs/admin/${RICH.id}`]: RICH,
  [`PUT /blogs/admin/${RICH.id}`]: RICH,
};
const H2_STYLE = 'margin-top: 0.35em; margin-bottom: 0.35em; line-height: 1.45; font-size: 1.5rem; font-weight: 600;';
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The control that follows a field's label (an input, textarea, select, or a select's button). */
const field = (page, label) => page
  .locator('main#admin-main :is(label, [data-label])')
  .filter({ hasText: new RegExp(`^\\s*${escape(label)}\\s*\\*?\\s*$`) })
  .first()
  .locator('xpath=following::*[self::input or self::textarea or self::select or self::button][1]');

/** Pick an option of a labelled select (a native one, or a select that opens a list). */
async function choose(page, label, option) {
  const control = field(page, label);
  if ((await control.evaluate((el) => el.tagName)) === 'SELECT') {
    await control.selectOption({ label: option });
  } else {
    // A list closes when what is around it scrolls: on a phone the settings scroll to the field first.
    await control.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await control.click();
    await page.getByRole('option', { name: option, exact: true }).click();
  }
  await expect.poll(() => shown(page, label)).toBe(option);
}

/** The option a labelled select shows. */
const shown = (page, label) => field(page, label).evaluate((el) => (el.tagName === 'SELECT' ? el.selectedOptions[0]?.text : el.textContent).trim());

/** Add each value to a list field (type, Enter), then add and remove `drop` with its own remove button. */
async function addAll(page, label, values, drop) {
  const input = field(page, label);
  for (const v of values) {
    await input.fill(v);
    await input.press('Enter');
    await expect(chip(page, v)).toBeVisible();
  }
  if (drop) {
    await input.fill(drop);
    await input.press('Enter');
    await expect(chip(page, drop)).toBeVisible();
    await chip(page, drop).locator('xpath=ancestor-or-self::*[.//button][1]').locator('button').first().click();
    await expect(chip(page, drop)).toHaveCount(0);
  }
}

/** A list's chip, by its words. */
const chip = (page, text) => page.locator('main#admin-main').locator(`xpath=.//*[text()[normalize-space()=${JSON.stringify(text)}]]`).first();

/** The settings column (Settings, or SEO), opened from the editor's bar. */
async function openSettings(page, tab = 'Settings') {
  const show = page.getByRole('button', { name: 'Show sidebar', exact: true });
  if (await show.count()) await show.click();
  await page.getByRole('button', { name: tab, exact: true }).click();
  await expect(page.getByRole('heading', { name: tab, exact: true })).toBeVisible();
}

/** The body's rich-text surface. */
const body = (page) => page.locator('main#admin-main .document-editor');

/**
 * Type into an empty body. Its first key makes the editor re-read the post
 * (the text becomes a paragraph) and the caret goes back to the start, as on
 * today's page: End puts it after that first letter again.
 */
async function typeFirst(page, text) {
  await page.keyboard.type(text[0]);
  await page.waitForTimeout(150);
  await page.keyboard.press('End');
  await page.keyboard.type(text.slice(1));
}

/** A toolbar button (it acts on mouse down, as the editor keeps its selection). */
const tool = (page, name) => page.locator('main#admin-main').getByRole('button', { name, exact: true }).first();

/** A tab signed in as `role`, the intro already seen. */
async function open(browser, testInfo, role) {
  const t = await openAs(browser, testInfo, role);
  await t.page.addInitScript((v) => localStorage.setItem('koott.admin.whatsNew.intro', v), WHATS_NEW_VERSION);
  t.setApi(API);
  return t;
}

let tab;
test.afterEach(async () => {
  await tab?.close();
  tab = null;
});

test('a new post with every field filled sends each field as before', async ({ browser }, testInfo) => {
  tab = await open(browser, testInfo, 'admin');
  const { page, requests } = tab;
  await page.goto('/admin/blogs/new');
  await expect(page.getByPlaceholder('Post title', { exact: true })).toBeVisible();
  await expect(page.locator('main#admin-main').getByText('New Post', { exact: true })).toBeVisible();
  await expect(page.locator('main#admin-main a[href="/admin/blogs"]').first()).toBeVisible();

  await page.getByPlaceholder('Post title', { exact: true }).fill(NEW_POST.title);
  await page.getByPlaceholder('Brief description (excerpt)', { exact: true }).fill(NEW_POST.excerpt);

  // The body: four lines typed, then each line selected and given its kind
  // from the toolbar (a heading from the block menu, bold, a bullet list).
  await body(page).click();
  await typeFirst(page, NEW_POST.intro);
  for (const line of [NEW_POST.heading, NEW_POST.bold, NEW_POST.points[0]]) {
    await page.keyboard.press('Enter');
    await page.keyboard.type(line);
  }
  await body(page).locator('p', { hasText: NEW_POST.heading }).selectText();
  await tool(page, 'Block type — paragraph, heading, quote, or code').click();
  await page.getByRole('option', { name: 'Heading 2', exact: true }).click();
  await expect(body(page).locator('h2')).toHaveText(NEW_POST.heading);
  await body(page).locator('p', { hasText: NEW_POST.bold }).selectText();
  await tool(page, 'Bold').click();
  await expect(body(page).locator('b, strong')).toHaveText(NEW_POST.bold);
  await body(page).locator('p', { hasText: NEW_POST.points[0] }).selectText();
  await tool(page, 'Bullet list').click();
  await expect(body(page).locator('li')).toHaveText([NEW_POST.points[0]]);
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type(NEW_POST.points[1]);
  await expect(body(page).locator('li')).toHaveText(NEW_POST.points);
  await expect(page.locator('main#admin-main').getByText(/\d+ words/)).toBeVisible();

  await openSettings(page, 'Settings');
  await page.locator('main#admin-main input[type="file"]').first().setInputFiles({ name: NEW_POST.featured_image, mimeType: 'image/png', buffer: PNG });
  await expect(page.getByText('Image uploaded successfully').first()).toBeVisible();
  await expect(page.locator(`main#admin-main img[src*="reading-table"]`).first()).toBeVisible();
  await field(page, 'Author').fill(NEW_POST.author_name);
  await choose(page, 'Status', NEW_POST.status_label);
  await field(page, 'Read time (min)').fill(String(NEW_POST.read_time_minutes));
  // The category field suggests the site's category names (H153).
  expect(await page.locator('main#admin-main datalist option').evaluateAll((os) => os.map((o) => o.value))).toContain('Stress Management');
  await addAll(page, 'Category', NEW_POST.categories, NEW_POST.remove_category);
  await addAll(page, 'Tags', NEW_POST.tags, NEW_POST.remove_tag);

  await openSettings(page, 'SEO');
  await expect(page.getByText('Google Preview', { exact: true })).toBeVisible();
  await expect(field(page, 'URL Slug')).toHaveValue('helping-teenagers-with-exam-stress');
  await field(page, 'URL Slug').fill(NEW_POST.slug);
  await field(page, 'Meta title (≤60)').fill(NEW_POST.seo_title);
  await field(page, 'Meta description (≤160)').fill(NEW_POST.seo_description);
  await field(page, 'Focus keyword').fill(NEW_POST.focus_keyword);
  await addAll(page, 'Meta keywords (SEO)', NEW_POST.meta_keywords, NEW_POST.remove_meta_keyword);
  const index = page.getByRole('checkbox', { name: 'Index in search engines' });
  await expect(index).toBeChecked();
  // Clicked by its words: BoardUI's checkbox draws its own box over a hidden input (16.3b).
  await page.getByText('Index in search engines', { exact: true }).click();
  await expect(index).not.toBeChecked();

  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(page.getByText('Blog created successfully').first()).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/blogs$/);
  expect(sent(requests, 'POST', '/blogs/admin/upload-image')).toHaveLength(1);
  const posts = sent(requests, 'POST', '/blogs/admin');
  expect(posts).toHaveLength(1);
  expect(JSON.stringify(posts[0].body)).toBe(JSON.stringify({
    title: NEW_POST.title,
    excerpt: NEW_POST.excerpt,
    // The HTML Chrome and DocumentStyleEditor write for those steps (setBlockType styles its heading inline).
    content: `<p>${NEW_POST.intro}</p><h2 style="${H2_STYLE}">${NEW_POST.heading}</h2><p><b>${NEW_POST.bold}</b></p><p><ul><li>${NEW_POST.points[0]}</li><li>${NEW_POST.points[1]}</li></ul></p>`,
    structured_content: [],
    content_images: [],
    featured_image_url: NEW_POST.featured_image_url,
    author_name: NEW_POST.author_name,
    status: NEW_POST.status,
    tags: NEW_POST.tags,
    categories: NEW_POST.categories,
    read_time_minutes: NEW_POST.read_time_minutes,
    slug: NEW_POST.slug,
    seo_title: NEW_POST.seo_title,
    seo_description: NEW_POST.seo_description,
    focus_keyword: NEW_POST.focus_keyword,
    meta_keywords: NEW_POST.meta_keywords,
    canonical_url: '',
    no_index: true,
  }));
});

test('no title sends nothing', async ({ browser }, testInfo) => {
  tab = await open(browser, testInfo, 'admin');
  const { page, requests } = tab;
  await page.goto('/admin/blogs/new');
  await expect(page.getByPlaceholder('Post title', { exact: true })).toBeVisible();
  await page.getByPlaceholder('Post title', { exact: true }).fill('   ');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(page.getByText('Please enter a title').first()).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/blogs\/new$/);
  expect(sent(requests, 'POST', '/blogs/admin')).toEqual([]);
});

test('the richest post saved without a change sends back what it loaded', async ({ browser }, testInfo) => {
  tab = await open(browser, testInfo, 'admin');
  const { page, requests } = tab;
  await page.goto(`/admin/blogs/${RICH.id}/edit`);
  await expect(page.getByPlaceholder('Post title', { exact: true })).toHaveValue(RICH.title);
  await expect(page.getByPlaceholder('Brief description (excerpt)', { exact: true })).toHaveValue(RICH.excerpt);
  await expect(page.locator('main#admin-main').getByText('Published', { exact: true }).first()).toBeVisible();
  await expect(body(page).locator('h2')).toHaveText('Signs to watch for');
  await expect(page.getByRole('link', { name: 'Preview', exact: true })).toHaveAttribute('href', `/post/${RICH.slug}`);

  // Settings and SEO show what was loaded.
  await openSettings(page, 'Settings');
  await expect(field(page, 'Author')).toHaveValue(RICH.author_name);
  expect(await shown(page, 'Status')).toBe('Published');
  await expect(field(page, 'Read time (min)')).toHaveValue(String(RICH.read_time_minutes));
  for (const t of [...RICH.categories, ...RICH.tags]) await expect(chip(page, t)).toBeVisible();
  await openSettings(page, 'SEO');
  await expect(field(page, 'URL Slug')).toHaveValue(RICH.slug);
  await expect(field(page, 'Meta title (≤60)')).toHaveValue(RICH.seo_title);
  await expect(field(page, 'Meta description (≤160)')).toHaveValue(RICH.seo_description);
  await expect(field(page, 'Focus keyword')).toHaveValue(RICH.focus_keyword);
  for (const k of RICH.meta_keywords) await expect(chip(page, k)).toBeVisible();

  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Blog updated successfully').first()).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/blogs$/);
  // Loaded once or more (today's page asks twice: its load effect runs again as the sign-in settles).
  expect(sent(requests, 'GET', `/blogs/admin/${RICH.id}`).length).toBeGreaterThanOrEqual(1);
  const puts = sent(requests, 'PUT', `/blogs/admin/${RICH.id}`);
  expect(puts).toHaveLength(1);
  expect(JSON.stringify(puts[0].body)).toBe(JSON.stringify(pick(RICH, EDIT_FIELDS)));
  expect(JSON.stringify(puts[0].body.structured_content)).toBe(JSON.stringify(RICH.structured_content));
});

test('the preview shows the post in the public article', async ({ browser }, testInfo) => {
  tab = await open(browser, testInfo, 'admin');
  const { page, requests } = tab;
  await page.goto(`/admin/blogs/${RICH.id}/edit`);
  await expect(page.getByPlaceholder('Post title', { exact: true })).toHaveValue(RICH.title);
  await page.getByRole('button', { name: 'Preview', exact: true }).dispatchEvent('click');
  const dialog = page.getByRole('dialog', { name: 'Post preview' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('Preview — how this post will look on the site')).toBeVisible();
  await expect(dialog.locator('article[data-page="blog-post"]')).toBeVisible();
  await expect(dialog.getByRole('heading', { level: 1, name: RICH.title })).toBeVisible();
  await expect(dialog.getByRole('heading', { level: 2, name: 'Signs to watch for' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Close preview', exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: 'Preview', exact: true }).dispatchEvent('click');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  expect(requests.filter((r) => r.method !== 'GET')).toEqual([]);
});

test('Marketing: a new post and an edit send the same calls and go back to /marketing/blogs', async ({ browser }, testInfo) => {
  tab = await open(browser, testInfo, 'marketing');
  const { page, requests } = tab;

  await page.goto('/marketing/blogs/new');
  await expect(page.getByPlaceholder('Post title', { exact: true })).toBeVisible();
  await expect(page.locator('main#admin-main a[href="/marketing/blogs"]').first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Cancel', exact: true })).toHaveAttribute('href', '/marketing/blogs');
  await page.getByPlaceholder('Post title', { exact: true }).fill('Sleep and screens');
  await body(page).click();
  await typeFirst(page, 'Screens before bed keep minds awake.');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(page).toHaveURL(/\/marketing\/blogs$/);
  // A new post's untouched fields go as the empty form holds them (the author: the signed-in name).
  const created = sent(requests, 'POST', '/blogs/admin');
  expect(created).toHaveLength(1);
  expect(JSON.stringify({ ...created[0].body, author_name: '<name>' })).toBe(JSON.stringify({
    title: 'Sleep and screens', excerpt: '', content: '<p>Screens before bed keep minds awake.</p>', structured_content: [], content_images: [],
    featured_image_url: '', author_name: '<name>', status: 'draft', tags: [], categories: [], read_time_minutes: 5, slug: '',
    seo_title: '', seo_description: '', focus_keyword: '', meta_keywords: [], canonical_url: '',
  }));

  await page.goto(`/marketing/blogs/${RICH.id}/edit`);
  await expect(page.getByPlaceholder('Post title', { exact: true })).toHaveValue(RICH.title);
  await expect(page.locator('main#admin-main a[href="/marketing/blogs"]').first()).toBeVisible();
  await page.getByPlaceholder('Post title', { exact: true }).fill('Anxiety in children');
  await openSettings(page, 'Settings');
  await choose(page, 'Status', 'Draft');
  await chip(page, 'children').locator('xpath=ancestor-or-self::*[.//button][1]').locator('button').first().click();
  await openSettings(page, 'SEO');
  await page.getByText('Index in search engines', { exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Index in search engines' })).not.toBeChecked();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/marketing\/blogs$/);
  const puts = sent(requests, 'PUT', `/blogs/admin/${RICH.id}`);
  expect(puts).toHaveLength(1);
  expect(JSON.stringify(puts[0].body)).toBe(JSON.stringify({
    ...pick(RICH, EDIT_FIELDS),
    title: 'Anxiety in children',
    status: 'draft',
    tags: ['anxiety', 'parenting'],
    no_index: true,
  }));
});
