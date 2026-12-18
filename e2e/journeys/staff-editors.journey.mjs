// Story 16.3, requirement 6 (16.3a: the careers editor): the content editors'
// forms at phone width and by keyboard. Each editor opens in the shell as its
// role with its fixture (e2e/support/fixtures/editors/) at 390 × 844: the page
// doesn't scroll sideways, every field and button of the form is reached by Tab
// with a visible focus ring and a programmatic name, and axe scans the form
// (scanScreen; the totals are held to axe-baseline.json). At 1280 the form
// fits too. Then a new job is made with the keyboard alone and saved.
//
// 16.3b, the blog editor: the same checks on its bar (page controls, toolbar,
// Preview, the page's actions), its settings column and its document at 390,
// the preview's bar (6.2's article under it is the public page, scanned by
// the blog journeys), and the editor at 1280.
//
// 16.3c, the Better Parenting and Assessment page builders: the same checks on
// the bar (Back, Hide Editor, View Live) and the panel (Basic Settings, Page
// Elements, Cancel, Save Changes) at 390, a section opened and closed by
// keyboard (focus goes to its heading, then back to its button), the Hero,
// Assigned Doctors and SEO editors scanned, the preview (7.2's ServicePage,
// scanned by the public journeys) shown with no .board-root above it, and the
// builder at 1280 with the panel beside the preview.
//
// 16.3d, the event page editor: the new-page form at 390 (every control, axe),
// the builder at 390 (the bar and the panel: Back to list, View live, Save
// changes, Close editor and every field of the always-open sections, axe;
// Close editor by keyboard shows the preview, 6.3's event page, with no
// .board-root above it, and Show editor brings the panel back), and both
// screens as Marketing at 1280 (the panel beside the preview, the way back
// to Marketing's list).

import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { openAs } from '../support/smoke.mjs';
import { THERAPISTS } from '../support/mock/fixtures/therapists.mjs';
import { scanScreen } from './support/axe.mjs';

const PHONE = { viewport: { width: 390, height: 844 } };
const DESKTOP = { viewport: { width: 1280, height: 860 } };
const WHATS_NEW_VERSION = readFileSync(new URL('../../src/components/admin/tour/tours.js', import.meta.url), 'utf8')
  .match(/WHATS_NEW_VERSION = '([^']+)'/)[1];
const { record: RICH } = JSON.parse(readFileSync(new URL('../support/fixtures/editors/careers.json', import.meta.url), 'utf8'));
const CAREERS_API = {
  'GET /careers/admin': { careers: [], pagination: { page: 1, limit: 500, total: 0 } },
  [`GET /careers/admin/${RICH.id}`]: RICH,
  'POST /careers/admin': { id: 'ca-new' },
};

/** [role, path, what the form shows when it's in, the form's controls that must take focus] */
const SCREENS = [
  ['admin', '/admin/careers/new', 'Create New Job', 26],
  ['admin', `/admin/careers/${RICH.id}/edit`, 'Edit Job', 32],
  ['hr', '/hr/careers/new', 'Create New Job', 26],
];

const { record: BLOG } = JSON.parse(readFileSync(new URL('../support/fixtures/editors/blogs.json', import.meta.url), 'utf8'));
const BLOGS_API = {
  'GET /blogs/admin': { blogs: [], pagination: { page: 1, limit: 200, total: 0 } },
  [`GET /blogs/admin/${BLOG.id}`]: BLOG,
};

async function open(browser, testInfo, role, size, api = CAREERS_API) {
  const tab = await openAs(browser, testInfo, role, size);
  await tab.page.addInitScript((v) => localStorage.setItem('koott.admin.whatsNew.intro', v), WHATS_NEW_VERSION);
  tab.setApi(api);
  return tab;
}

/** Scan once nothing is moving. */
async function scanSettled(page, name) {
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'), null, { timeout: 5000 }).catch(() => {});
  await scanScreen(page, name);
}

/** The page is no wider than the screen. */
const noSidewaysScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

/**
 * How a focused control and what draws its ring look: its own, its three
 * ancestors' and (for a checkbox) its label's parts' outline and box-shadow.
 */
const ringLook = (el) => {
  const nodes = [el];
  for (let n = el.parentElement, i = 0; n && i < 3; n = n.parentElement, i += 1) nodes.push(n);
  const label = el.closest('label');
  if (label) nodes.push(...label.querySelectorAll('*'));
  return nodes.map((n) => {
    const cs = getComputedStyle(n);
    return `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor} | ${cs.boxShadow}`;
  }).join(' ; ');
};

/** The name a screen reader reads for a control (aria-label, aria-labelledby, its <label>s, its text). */
const nameOf = (el) => {
  const byIds = (ids) => ids.split(/\s+/).map((id) => document.getElementById(id)?.textContent || '').join(' ');
  const name = el.getAttribute('aria-label')
    || (el.getAttribute('aria-labelledby') ? byIds(el.getAttribute('aria-labelledby')) : '')
    || [...(el.labels || [])].map((l) => l.textContent).join(' ')
    || el.getAttribute('placeholder')
    || el.textContent;
  return (name || '').trim();
};

/**
 * Tab through the form (the page header's Back and Delete, then every field and
 * button). Each control: its name, and whether moving focus away changes how it
 * looks (its focus ring).
 */
async function walkForm(page, max = 150, scope = '#admin-main form, #admin-main header') {
  const seen = [];
  let prev = null;
  for (let i = 0; i < max; i += 1) {
    await page.keyboard.press('Tab');
    await page.waitForTimeout(150);
    if (prev) {
      const after = await prev.handle.evaluate(ringLook);
      seen.push({ what: prev.what, name: prev.name, ring: after !== prev.look });
      prev = null;
    }
    const handle = await page.evaluateHandle(() => document.activeElement);
    const info = await handle.evaluate((el, sel) => ({ inForm: Boolean(el.closest(sel)), tag: el.tagName.toLowerCase(), type: el.getAttribute('type') || el.getAttribute('role') || '' }), scope);
    if (!info.inForm) {
      if (seen.length) break;
      continue;
    }
    prev = { handle, look: await handle.evaluate(ringLook), what: `${info.tag}${info.type ? `[${info.type}]` : ''}`, name: await handle.evaluate(nameOf) };
  }
  return seen;
}

for (const [role, path, shows, controls] of SCREENS) {
  test(`careers editor ${path} as ${role} at 390: no sideways scroll, every control by keyboard with a ring and a name, axe`, async ({ browser }, testInfo) => {
    const tab = await open(browser, testInfo, role, PHONE);
    try {
      await tab.page.goto(path);
      await expect(tab.page.getByRole('heading', { level: 1, name: shows })).toBeVisible();
      expect(await noSidewaysScroll(tab.page), 'no sideways page scroll').toBe(true);
      const walked = await walkForm(tab.page);
      expect(walked.length, 'every control in the form takes focus').toBeGreaterThanOrEqual(controls);
      expect(walked.filter((c) => !c.ring).map((c) => `${c.what} ${c.name}`), 'focused controls show a ring').toEqual([]);
      expect(walked.filter((c) => !c.name).map((c) => c.what), 'every control has a name').toEqual([]);
      // HR opens the same page as admin's: scanned once, as admin.
      if (role === 'admin') await scanSettled(tab.page, `Staff editors · careers ${path.includes('/edit') ? 'edit' : 'new'} · 390`);
      expect(tab.errors, 'no uncaught or console errors').toEqual([]);
    } finally {
      await tab.close();
    }
  });
}

test('careers editor at 1280: the form fits beside the menu', async ({ browser }, testInfo) => {
  const tab = await open(browser, testInfo, 'admin', DESKTOP);
  try {
    for (const [path, shows] of [['/admin/careers/new', 'Create New Job'], [`/admin/careers/${RICH.id}/edit`, 'Edit Job']]) {
      await tab.page.goto(path);
      await expect(tab.page.getByRole('heading', { level: 1, name: shows })).toBeVisible();
      expect(await noSidewaysScroll(tab.page), `${path}: no sideways page scroll`).toBe(true);
    }
    expect(tab.errors).toEqual([]);
  } finally {
    await tab.close();
  }
});

test('careers editor at 390: a new job made and saved with the keyboard alone', async ({ browser }, testInfo) => {
  const tab = await open(browser, testInfo, 'hr', PHONE);
  const { page, requests } = tab;
  try {
    await page.goto('/hr/careers/new');
    await expect(page.getByRole('heading', { level: 1, name: 'Create New Job' })).toBeVisible();
    const tabTo = async (locator) => {
      for (let i = 0; i < 150 && !(await locator.evaluate((el) => el === document.activeElement || el.contains(document.activeElement))); i += 1) {
        await page.keyboard.press('Tab');
      }
      await expect(locator).toBeFocused();
    };
    await tabTo(page.getByRole('textbox', { name: 'Title', exact: true }));
    await page.keyboard.type('Receptionist');
    await tabTo(page.getByRole('textbox', { name: 'Description', exact: true }));
    await page.keyboard.type('Front desk in Kochi.');
    await tabTo(page.getByPlaceholder('Responsibility 1', { exact: true }));
    await page.keyboard.type('Greet families');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter'); // + Add responsibility
    await expect(page.getByPlaceholder('Responsibility 2', { exact: true })).toBeVisible();
    const type = page.getByRole('button', { name: /Employment Type/ });
    await tabTo(type);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('listbox')).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(type).toContainText('Part-time');
    await tabTo(page.getByRole('checkbox', { name: 'Remote', exact: true }));
    await page.keyboard.press('Space');
    await expect(page.getByRole('checkbox', { name: 'Remote', exact: true })).toBeChecked();
    await tabTo(page.getByRole('button', { name: 'Create Job', exact: true }));
    expect(await noSidewaysScroll(page)).toBe(true);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/hr\/careers$/);
    const posts = requests.filter((r) => r.method === 'POST' && r.path === '/careers/admin');
    expect(posts).toHaveLength(1);
    expect(posts[0].body).toMatchObject({
      title: 'Receptionist', description: 'Front desk in Kochi.', responsibilities: 'Greet families\n', employment_type: 'Part-time', is_remote: true, status: 'draft',
    });
    expect(tab.errors).toEqual([]);
  } finally {
    await tab.close();
  }
});

/* ---- 16.3b: the blog editor ---------------------------------------------- */

/** The blog editor: its bar, its settings column and its document. */
const BLOG_EDITOR = '#admin-main header, #admin-main aside, #admin-main [data-blog-cms-editor], #admin-main textarea';

/** [path, what the bar shows when it's in, the editor's controls that must take focus (settings shown)] */
const BLOG_SCREENS = [
  ['/admin/blogs/new', 'New Post', 30],
  [`/admin/blogs/${BLOG.id}/edit`, 'Published', 30],
];

for (const [path, shows, controls] of BLOG_SCREENS) {
  test(`blog editor ${path} as admin at 390: no sideways scroll, every control by keyboard with a ring and a name, axe`, async ({ browser }, testInfo) => {
    const tab = await open(browser, testInfo, 'admin', PHONE, BLOGS_API);
    const { page } = tab;
    try {
      await page.goto(path);
      await expect(page.locator('#admin-main').getByText(shows, { exact: true })).toBeVisible();
      await expect(page.getByPlaceholder('Post title')).toBeVisible();
      expect(await noSidewaysScroll(page), 'no sideways page scroll').toBe(true);
      await page.getByRole('button', { name: 'Show sidebar' }).click();
      await expect(page.getByRole('heading', { level: 2, name: 'Settings' })).toBeVisible();
      expect(await noSidewaysScroll(page), 'no sideways page scroll with the settings shown').toBe(true);
      await page.locator('#admin-main').focus();
      const walked = await walkForm(page, 150, BLOG_EDITOR);
      expect(walked.length, 'every control in the editor takes focus').toBeGreaterThanOrEqual(controls);
      expect(walked.filter((c) => !c.ring).map((c) => `${c.what} ${c.name}`), 'focused controls show a ring').toEqual([]);
      expect(walked.filter((c) => !c.name).map((c) => c.what), 'every control has a name').toEqual([]);
      const kind = path.includes('/edit') ? 'edit' : 'new';
      await scanSettled(page, `Staff editors · blog ${kind} · 390`);
      await page.getByRole('button', { name: 'SEO', exact: true }).click();
      await expect(page.getByRole('heading', { level: 2, name: 'SEO' })).toBeVisible();
      expect(await noSidewaysScroll(page), 'no sideways page scroll on SEO').toBe(true);
      await scanSettled(page, `Staff editors · blog ${kind} SEO · 390`);
      expect(tab.errors, 'no uncaught or console errors').toEqual([]);
    } finally {
      await tab.close();
    }
  });
}

test('blog editor preview at 390: opens by keyboard, Close preview takes focus, Escape returns it', async ({ browser }, testInfo) => {
  const tab = await open(browser, testInfo, 'admin', PHONE, BLOGS_API);
  const { page } = tab;
  try {
    await page.goto(`/admin/blogs/${BLOG.id}/edit`);
    await expect(page.getByPlaceholder('Post title')).toHaveValue(BLOG.title);
    const preview = page.getByRole('button', { name: 'Preview', exact: true });
    await preview.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Post preview' });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('article[data-page="blog-post"] h1')).toHaveText(BLOG.title);
    await expect(page.getByRole('button', { name: 'Close preview' })).toBeFocused();
    expect(await dialog.locator('[data-public-preview]').evaluate((el) => el.closest('.board-root, main')?.tagName), 'no .board-root between the article and main').toBe('MAIN');
    expect(await noSidewaysScroll(page)).toBe(true);
    await scanSettled(page, 'Staff editors · blog preview · 390');
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(preview).toBeFocused();
    expect(tab.errors).toEqual([]);
  } finally {
    await tab.close();
  }
});

test('blog editor at 1280: the bar, the settings and the document fit beside the menu', async ({ browser }, testInfo) => {
  const tab = await open(browser, testInfo, 'marketing', DESKTOP, BLOGS_API);
  const { page } = tab;
  try {
    for (const [path, shows] of [['/marketing/blogs/new', 'New Post'], [`/marketing/blogs/${BLOG.id}/edit`, 'Published']]) {
      await page.goto(path);
      await expect(page.locator('#admin-main').getByText(shows, { exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'Show sidebar' }).click();
      await expect(page.getByRole('heading', { level: 2, name: 'Settings' })).toBeVisible();
      expect(await noSidewaysScroll(page), `${path}: no sideways page scroll`).toBe(true);
      // The whole toolbar shows at 1280 (it scrolls inside itself only on narrow screens).
      const clipped = await page.locator('#admin-main header [role="group"][aria-label="History and inserts"]').evaluate((el) => {
        const r = el.getBoundingClientRect();
        let box = el.parentElement;
        while (box && getComputedStyle(box).overflowX === 'visible') box = box.parentElement;
        return box ? r.right > box.getBoundingClientRect().right + 1 : false;
      });
      expect(clipped, `${path}: the toolbar's last group is in view`).toBe(false);
    }
    expect(tab.errors).toEqual([]);
  } finally {
    await tab.close();
  }
});

/* ---- 16.3c: the Better Parenting and Assessment page builders ------------ */

const fixture = (name) => JSON.parse(readFileSync(new URL(`../support/fixtures/editors/${name}.json`, import.meta.url), 'utf8')).record;
const BP = fixture('betterParenting');
const AS = fixture('assessments');
const THERAPIST_LIST = { 'GET /public/psychologists': { psychologists: THERAPISTS.slice(0, 3) } };
const BUILDER_APIS = {
  'better-parenting': { ...THERAPIST_LIST, [`GET /better-parenting/admin/${BP.id}`]: BP },
  assessments: { ...THERAPIST_LIST, [`GET /assessments/admin/${AS.id}`]: AS },
};

/** The builder's bar and panel (the preview beside them is the public page). */
const BUILDER = '#admin-main [data-builder-bar], #admin-main aside';

/** [kind, path, the panel's title, the sections scanned on an edit, the controls that must take focus] */
const BUILDER_SCREENS = [
  ['better-parenting', '/admin/better-parenting/create', 'Better Parenting - Page Builder', [], 18],
  ['better-parenting', `/admin/better-parenting/edit/${BP.id}`, 'Better Parenting - Page Builder', [['Hero Section', 'Edit Hero Section'], ['SEO Settings', 'SEO Settings']], 18],
  ['assessments', '/admin/assessments/create', 'Page Builder', [], 20],
  ['assessments', `/admin/assessments/edit/${AS.id}`, 'Page Builder', [['Hero Section', 'Edit Hero Section'], ['Assigned Doctors', 'Assign Doctors for Assessment Booking'], ['SEO Settings', 'SEO Settings']], 20],
];

for (const [kind, path, panel, sections, controls] of BUILDER_SCREENS) {
  test(`${kind} builder ${path} as admin at 390: no sideways scroll, every control by keyboard with a ring and a name, axe`, async ({ browser }, testInfo) => {
    const tab = await open(browser, testInfo, 'admin', PHONE, BUILDER_APIS[kind]);
    const { page } = tab;
    const words = kind === 'assessments' ? 'assessment' : 'better parenting';
    const edit = path.includes('/edit/') ? 'edit' : 'new';
    try {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 2, name: panel })).toBeVisible();
      if (edit === 'edit') await expect(page.getByRole('textbox', { name: 'Slug', exact: true })).toHaveValue(kind === 'assessments' ? AS.slug : BP.slug);
      expect(await noSidewaysScroll(page), 'no sideways page scroll').toBe(true);
      await page.locator('#admin-main').focus();
      const walked = await walkForm(page, 150, BUILDER);
      expect(walked.length, 'every control in the bar and the panel takes focus').toBeGreaterThanOrEqual(controls);
      expect(walked.filter((c) => !c.ring).map((c) => `${c.what} ${c.name}`), 'focused controls show a ring').toEqual([]);
      expect(walked.filter((c) => !c.name).map((c) => c.what), 'every control has a name').toEqual([]);
      await scanSettled(page, `Staff editors · ${words} ${edit} · 390`);

      // A section by keyboard: focus goes to its heading, Close Editor gives it back.
      for (const [button, title] of sections) {
        const opener = page.getByRole('button', { name: button, exact: true });
        await opener.focus();
        await page.keyboard.press('Enter');
        await expect(page.getByRole('heading', { level: 3, name: title, exact: true })).toBeFocused();
        expect(await noSidewaysScroll(page), `${button}: no sideways page scroll`).toBe(true);
        const inside = await walkForm(page, 150, '#admin-main aside');
        expect(inside.filter((c) => !c.ring).map((c) => `${c.what} ${c.name}`), `${button}: focused controls show a ring`).toEqual([]);
        expect(inside.filter((c) => !c.name).map((c) => c.what), `${button}: every control has a name`).toEqual([]);
        await scanSettled(page, `Staff editors · ${words} ${edit} ${button} · 390`);
        const close = page.getByRole('button', { name: 'Close Editor', exact: true });
        await close.focus();
        await page.keyboard.press('Enter');
        await expect(opener).toBeFocused();
      }

      // Hide Editor shows the preview: the public page, with no .board-root above it.
      await page.getByRole('button', { name: 'Hide Editor', exact: true }).click();
      const preview = page.locator('#admin-main [data-public-preview]');
      await expect(preview.locator('[data-k-skin="dec12"]')).toBeVisible();
      expect(await preview.evaluate((el) => el.closest('.board-root, main')?.tagName), 'no .board-root between the preview and main').toBe('MAIN');
      expect(await noSidewaysScroll(page), 'no sideways page scroll on the preview').toBe(true);
      await page.getByRole('button', { name: 'Show Editor', exact: true }).click();
      await expect(page.getByRole('heading', { level: 2, name: panel })).toBeVisible();
      expect(tab.errors, 'no uncaught or console errors').toEqual([]);
    } finally {
      await tab.close();
    }
  });
}

test('page builders at 1280: the panel beside the preview, inside the shell', async ({ browser }, testInfo) => {
  for (const [role, kind, path, panel] of [
    ['admin', 'better-parenting', `/admin/better-parenting/edit/${BP.id}`, 'Better Parenting - Page Builder'],
    ['marketing', 'assessments', `/marketing/assessments/edit/${AS.id}`, 'Page Builder'],
    ['marketing', 'assessments', '/marketing/assessments/create', 'Page Builder'],
  ]) {
    const tab = await open(browser, testInfo, role, DESKTOP, BUILDER_APIS[kind]);
    const { page } = tab;
    try {
      await page.goto(path);
      const aside = page.getByRole('complementary', { name: panel });
      await expect(aside).toBeVisible();
      const preview = page.locator('#admin-main [data-public-preview]');
      await expect(preview.locator('[data-k-skin="dec12"]')).toBeVisible();
      expect(await noSidewaysScroll(page), `${path}: no sideways page scroll`).toBe(true);
      const [a, p] = [await aside.boundingBox(), await preview.boundingBox()];
      expect(p.x, `${path}: the preview sits beside the panel`).toBeGreaterThanOrEqual(a.x + a.width - 1);
      await expect(page.getByRole('link', { name: kind === 'assessments' ? 'Back to Assessments' : 'Back to Better Parenting' }))
        .toHaveAttribute('href', kind === 'assessments' ? '/marketing/assessments' : '/admin/better-parenting');
      expect(tab.errors).toEqual([]);
    } finally {
      await tab.close();
    }
  }
});

/* ---- 16.3d: the event page editor ---------------------------------------- */

const EV = fixture('events');
const EVENT_API = {
  'GET /event-pages/admin': { pages: [], pagination: { page: 1, limit: 200, total: 0 } },
  [`GET /event-pages/admin/${EV.id}`]: EV,
};

/** The event builder's bar and panel (the preview beside them is the public page). */
const EVENT_BUILDER = '#admin-main [data-builder-bar], #admin-main aside';

test('event page editor /admin/events-cms/create as admin at 390: no sideways scroll, every control by keyboard with a ring and a name, axe', async ({ browser }, testInfo) => {
  const tab = await open(browser, testInfo, 'admin', PHONE, EVENT_API);
  const { page } = tab;
  try {
    await page.goto('/admin/events-cms/create');
    await expect(page.getByRole('heading', { level: 1, name: 'New event page' })).toBeVisible();
    expect(await noSidewaysScroll(page), 'no sideways page scroll').toBe(true);
    const walked = await walkForm(page);
    expect(walked.length, 'every control in the form takes focus').toBeGreaterThanOrEqual(7);
    expect(walked.filter((c) => !c.ring).map((c) => `${c.what} ${c.name}`), 'focused controls show a ring').toEqual([]);
    expect(walked.filter((c) => !c.name).map((c) => c.what), 'every control has a name').toEqual([]);
    await scanSettled(page, 'Staff editors · event page new · 390');
    expect(tab.errors, 'no uncaught or console errors').toEqual([]);
  } finally {
    await tab.close();
  }
});

test(`event page editor /admin/events-cms/${EV.id}/edit as admin at 390: every control by keyboard, axe, the preview by Close editor`, async ({ browser }, testInfo) => {
  const tab = await open(browser, testInfo, 'admin', PHONE, EVENT_API);
  const { page } = tab;
  try {
    await page.goto(`/admin/events-cms/${EV.id}/edit`);
    await expect(page.getByRole('heading', { level: 2, name: 'Event page builder' })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Topic', exact: true })).toHaveValue(EV.cms_data.topic);
    expect(await noSidewaysScroll(page), 'no sideways page scroll').toBe(true);
    await page.locator('#admin-main').focus();
    const walked = await walkForm(page, 150, EVENT_BUILDER);
    expect(walked.length, 'every control in the bar and the panel takes focus').toBeGreaterThanOrEqual(28);
    expect(walked.filter((c) => !c.ring).map((c) => `${c.what} ${c.name}`), 'focused controls show a ring').toEqual([]);
    expect(walked.filter((c) => !c.name).map((c) => c.what), 'every control has a name').toEqual([]);
    await scanSettled(page, 'Staff editors · event page edit · 390');

    // Close editor shows the preview: the public event page, with no .board-root above it.
    await page.getByRole('button', { name: 'Close editor', exact: true }).focus();
    await page.keyboard.press('Enter');
    const show = page.getByRole('button', { name: 'Show editor', exact: true });
    await expect(show).toBeFocused();
    const preview = page.locator('#admin-main [data-public-preview]');
    await expect(preview.locator('[data-k-skin="dec12"] article h1')).toHaveText(EV.cms_data.topic);
    expect(await preview.evaluate((el) => el.closest('.board-root, main')?.tagName), 'no .board-root between the preview and main').toBe('MAIN');
    expect(await noSidewaysScroll(page), 'no sideways page scroll on the preview').toBe(true);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Close editor', exact: true })).toBeFocused();
    await expect(page.getByRole('heading', { level: 2, name: 'Event page builder' })).toBeVisible();
    expect(tab.errors, 'no uncaught or console errors').toEqual([]);
  } finally {
    await tab.close();
  }
});

test('event page editor at 1280 as Marketing: the form fits, the panel beside the preview, the way back to Marketing\'s list', async ({ browser }, testInfo) => {
  const tab = await open(browser, testInfo, 'marketing', DESKTOP, EVENT_API);
  const { page } = tab;
  try {
    await page.goto('/marketing/events-cms/create');
    await expect(page.getByRole('heading', { level: 1, name: 'New event page' })).toBeVisible();
    expect(await noSidewaysScroll(page), 'create: no sideways page scroll').toBe(true);
    await expect(page.getByRole('link', { name: 'Cancel', exact: true })).toHaveAttribute('href', '/marketing/events-cms');

    await page.goto(`/marketing/events-cms/${EV.id}/edit`);
    const aside = page.getByRole('complementary', { name: 'Event page builder' });
    await expect(aside).toBeVisible();
    const preview = page.locator('#admin-main [data-public-preview]');
    await expect(preview.locator('[data-k-skin="dec12"]')).toBeVisible();
    expect(await noSidewaysScroll(page), 'edit: no sideways page scroll').toBe(true);
    const [a, p] = [await aside.boundingBox(), await preview.boundingBox()];
    expect(p.x, 'the preview sits beside the panel').toBeGreaterThanOrEqual(a.x + a.width - 1);
    await expect(page.getByRole('link', { name: 'Back to list', exact: true })).toHaveAttribute('href', '/marketing/events-cms');
    await expect(page.getByRole('button', { name: 'Show editor', exact: true })).toHaveCount(0);
    expect(tab.errors).toEqual([]);
  } finally {
    await tab.close();
  }
});
