// Story 16.3 (16.3a Careers), requirement 2: what the careers editor saves is
// unchanged. Written and passed against today's pages (the two full-page
// editors at /admin/careers/new and /admin/careers/[id]/edit, which /hr
// re-exports) before the editor moved onto BoardUI parts, then passed
// unchanged on the rebuilt editor.
//
// - A new job with every field kind filled (e2e/support/fixtures/editors/careers.json
//   `create`): POST /careers/admin with each field as the page sent it.
// - The richest job (fixture `record`) opened and saved without a change: the
//   PUT body equals what was loaded, field by field.
// - An HR new job and an HR edit: the same calls, and the way back is /hr/careers.
// - The checks before a save (a blank title or description sends nothing), and
//   Delete.
//
// Fields are found by the words on screen: a field by its label, a point by its
// placeholder, a toggle by its name, so the test reads the same on both pages.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { openAs } from './support/smoke.mjs';

// The admin's "What's new" intro (seen once per version) covers the page: mark it seen.
const WHATS_NEW_VERSION = readFileSync(new URL('../src/components/admin/tour/tours.js', import.meta.url), 'utf8')
  .match(/WHATS_NEW_VERSION = '([^']+)'/)[1];
const FIXTURE = JSON.parse(readFileSync(new URL('./support/fixtures/editors/careers.json', import.meta.url), 'utf8'));
const { create: NEW_JOB, record: RICH } = FIXTURE;

/** The fields the editor sends, in its order. */
const FORM_FIELDS = [
  'title', 'slug', 'short_description', 'description', 'responsibilities', 'requirements', 'benefits',
  'location', 'employment_type', 'department', 'experience_level', 'min_experience_years', 'max_experience_years',
  'application_email', 'application_url', 'is_remote', 'is_featured', 'status', 'seo_title', 'seo_description',
];
const pick = (o) => Object.fromEntries(FORM_FIELDS.map((k) => [k, o[k]]));
const sent = (requests, method, path) => requests.filter((r) => r.method === method && r.path === path);
const LIST_API = { 'GET /careers/admin': { careers: [], pagination: { page: 1, limit: 500, total: 0 } } };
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
    await control.click();
    await page.getByRole('option', { name: option, exact: true }).click();
  }
  await expect.poll(() => shown(page, label)).toBe(option);
}

/** The option a labelled select shows. */
const shown = (page, label) => field(page, label).evaluate((el) => (el.tagName === 'SELECT' ? el.selectedOptions[0]?.text : el.textContent).trim());

/** Turn a named toggle on or off by its words. */
async function toggle(page, name, on) {
  const box = page.getByRole('checkbox', { name, exact: true });
  if ((await box.isChecked()) !== on) {
    await page.locator('main#admin-main label').filter({ hasText: new RegExp(`^\\s*${name}\\s*$`) }).click();
  }
  await expect(box).toBeChecked({ checked: on });
}

/** Type a list's points: the first box, then "+ Add …" for each next one. */
async function fillPoints(page, singular, items) {
  for (let i = 0; i < items.length; i += 1) {
    if (i > 0) await page.getByRole('button', { name: `+ Add ${singular.toLowerCase()}`, exact: true }).click();
    await page.getByPlaceholder(`${singular} ${i + 1}`, { exact: true }).fill(items[i]);
  }
}

/** Delete, confirmed (the browser's confirm, or a confirm dialog's Delete). */
async function deleteJob(page) {
  page.once('dialog', (d) => d.accept());
  await page.locator('main#admin-main').getByRole('button', { name: 'Delete', exact: true }).first().click();
  const confirm = page.getByRole('alertdialog');
  await confirm.waitFor({ timeout: 3000 }).then(() => confirm.getByRole('button', { name: 'Delete', exact: true }).click()).catch(() => {});
}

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

test('a new job with every field filled sends each field as before', async ({ browser }, testInfo) => {
  tab = await open(browser, testInfo, 'admin');
  const { page, requests } = tab;
  tab.setApi({ ...LIST_API, 'POST /careers/admin': { id: 'ca-new' } });
  await page.goto('/admin/careers/new');
  await expect(page.getByText('Create New Job', { exact: true })).toBeVisible();

  // The words a new job shows: placeholders and the point lists' help.
  for (const p of ['e.g. Child Psychologist', 'auto-generated from title', 'One-liner shown on the careers listing page', 'Detailed job description...', 'e.g. Bangalore / Remote', 'e.g. Psychology', 'hey@koott.com', 'https://forms.google.com/...']) {
    await expect(page.getByPlaceholder(p, { exact: true })).toBeVisible();
  }
  for (const h of ['Add each responsibility as a separate point.', 'Add each requirement as a separate point.', 'Add each benefit as a separate point.']) {
    await expect(page.getByText(h, { exact: true })).toBeVisible();
  }

  await field(page, 'Title').fill(NEW_JOB.title);
  await field(page, 'Slug (optional)').fill(NEW_JOB.slug);
  await field(page, 'Short Description').fill(NEW_JOB.short_description);
  await field(page, 'Description').fill(NEW_JOB.description);
  await fillPoints(page, 'Responsibility', NEW_JOB.responsibilities);
  await fillPoints(page, 'Requirement', NEW_JOB.requirements);
  await fillPoints(page, 'Benefit', NEW_JOB.benefits);
  await field(page, 'Location').fill(NEW_JOB.location);
  await choose(page, 'Employment Type', NEW_JOB.employment_type);
  await field(page, 'Department').fill(NEW_JOB.department);
  await choose(page, 'Experience Level', NEW_JOB.experience_level_label);
  await field(page, 'Min Experience (years)').fill(NEW_JOB.min_experience_years);
  await field(page, 'Max Experience (years)').fill(NEW_JOB.max_experience_years);
  await field(page, 'Application Email').fill(NEW_JOB.application_email);
  await field(page, 'Application URL (optional)').fill(NEW_JOB.application_url);
  await toggle(page, 'Remote', NEW_JOB.is_remote);
  await toggle(page, 'Featured', NEW_JOB.is_featured);
  await choose(page, 'Status', NEW_JOB.status_label);
  await field(page, 'SEO Title').fill(NEW_JOB.seo_title);
  await field(page, 'SEO Description').fill(NEW_JOB.seo_description);

  await page.getByRole('button', { name: 'Create Job', exact: true }).click();
  await expect(page.getByText('Job created successfully')).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/careers$/);
  expect(sent(requests, 'POST', '/careers/admin').map((r) => r.body)).toEqual([{
    title: NEW_JOB.title,
    slug: NEW_JOB.slug,
    short_description: NEW_JOB.short_description,
    description: NEW_JOB.description,
    responsibilities: NEW_JOB.responsibilities.join('\n'),
    requirements: NEW_JOB.requirements.join('\n'),
    benefits: NEW_JOB.benefits.join('\n'),
    location: NEW_JOB.location,
    employment_type: NEW_JOB.employment_type,
    department: NEW_JOB.department,
    experience_level: NEW_JOB.experience_level,
    min_experience_years: Number(NEW_JOB.min_experience_years),
    max_experience_years: Number(NEW_JOB.max_experience_years),
    application_email: NEW_JOB.application_email,
    application_url: NEW_JOB.application_url,
    is_remote: NEW_JOB.is_remote,
    is_featured: NEW_JOB.is_featured,
    status: NEW_JOB.status,
    seo_title: NEW_JOB.seo_title,
    seo_description: NEW_JOB.seo_description,
  }]);
});

test('a blank title or description sends nothing', async ({ browser }, testInfo) => {
  tab = await open(browser, testInfo, 'admin');
  const { page, requests } = tab;
  tab.setApi({ ...LIST_API, 'POST /careers/admin': { id: 'ca-new' } });
  await page.goto('/admin/careers/new');
  await expect(page.getByText('Create New Job', { exact: true })).toBeVisible();

  // Empty: the browser's required check stops the form at the title.
  await page.getByRole('button', { name: 'Create Job', exact: true }).click();
  expect(await field(page, 'Title').evaluate((el) => el.validity.valueMissing)).toBe(true);
  // Spaces pass the browser's check; the page's own checks name the field.
  await field(page, 'Title').fill('   ');
  await field(page, 'Description').fill('Something');
  await page.getByRole('button', { name: 'Create Job', exact: true }).click();
  await expect(page.getByText('Title is required')).toBeVisible();
  await field(page, 'Title').fill('A job');
  await field(page, 'Description').fill('   ');
  await page.getByRole('button', { name: 'Create Job', exact: true }).click();
  await expect(page.getByText('Description is required')).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/careers\/new$/);
  expect(sent(requests, 'POST', '/careers/admin')).toEqual([]);
});

test('the richest job saved without a change sends back what it loaded', async ({ browser }, testInfo) => {
  tab = await open(browser, testInfo, 'admin');
  const { page, requests } = tab;
  tab.setApi({ ...LIST_API, [`GET /careers/admin/${RICH.id}`]: RICH, [`PUT /careers/admin/${RICH.id}`]: RICH });
  await page.goto(`/admin/careers/${RICH.id}/edit`);
  await expect(page.getByText('Edit Job', { exact: true })).toBeVisible();

  // What it shows: every field as loaded.
  await expect(field(page, 'Title')).toHaveValue(RICH.title);
  await expect(field(page, 'Slug')).toHaveValue(RICH.slug);
  await expect(field(page, 'Description')).toHaveValue(RICH.description);
  await expect(page.getByPlaceholder('Responsibility 3', { exact: true })).toHaveValue('Mentor junior therapists');
  await expect(page.getByPlaceholder('Benefit 2', { exact: true })).toHaveValue('Conference budget');
  expect(await shown(page, 'Employment Type')).toBe('Contract');
  expect(await shown(page, 'Experience Level')).toBe('Senior');
  await expect(field(page, 'Min Experience (years)')).toHaveValue('5');
  await expect(page.getByRole('checkbox', { name: 'Remote', exact: true })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Featured', exact: true })).toBeChecked();
  expect(await shown(page, 'Status')).toBe('Open (visible on site)');
  await expect(field(page, 'SEO Description')).toHaveValue(RICH.seo_description);

  await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
  await expect(page.getByText('Job updated successfully')).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/careers$/);
  expect(sent(requests, 'GET', `/careers/admin/${RICH.id}`)).toHaveLength(1);
  const puts = sent(requests, 'PUT', `/careers/admin/${RICH.id}`);
  expect(puts).toHaveLength(1);
  expect(puts[0].body).toEqual(pick(RICH));
});

test('HR: a new job and an edit send the same calls and go back to /hr/careers', async ({ browser }, testInfo) => {
  tab = await open(browser, testInfo, 'hr');
  const { page, requests } = tab;
  tab.setApi({ ...LIST_API, 'POST /careers/admin': { id: 'ca-new' }, [`GET /careers/admin/${RICH.id}`]: RICH, [`PUT /careers/admin/${RICH.id}`]: RICH });

  await page.goto('/hr/careers/new');
  await expect(page.getByText('Create New Job', { exact: true })).toBeVisible();
  await expect(page.locator('main#admin-main a[href="/hr/careers"]').first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Cancel', exact: true })).toHaveAttribute('href', '/hr/careers');
  await field(page, 'Title').fill('Receptionist');
  await field(page, 'Description').fill('Front desk in Kochi.');
  await page.getByRole('button', { name: 'Create Job', exact: true }).click();
  await expect(page).toHaveURL(/\/hr\/careers$/);
  // A new job's untouched fields go as the empty form holds them (experience '' on create).
  expect(sent(requests, 'POST', '/careers/admin').map((r) => r.body)).toEqual([{
    title: 'Receptionist', slug: '', short_description: '', description: 'Front desk in Kochi.',
    responsibilities: '', requirements: '', benefits: '', location: '', employment_type: 'Full-time',
    department: '', experience_level: '', min_experience_years: '', max_experience_years: '',
    application_email: '', application_url: '', is_remote: false, is_featured: false, status: 'draft',
    seo_title: '', seo_description: '',
  }]);

  await page.goto(`/hr/careers/${RICH.id}/edit`);
  await expect(page.getByText('Edit Job', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Cancel', exact: true })).toHaveAttribute('href', '/hr/careers');
  await field(page, 'Title').fill('Lead Speech Therapist');
  await field(page, 'Min Experience (years)').fill('');
  await page.getByPlaceholder('Requirement 2', { exact: true }).fill('');
  await toggle(page, 'Featured', false);
  await choose(page, 'Status', 'Closed');
  await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
  await expect(page).toHaveURL(/\/hr\/careers$/);
  // An emptied experience goes as null on an edit; an emptied point drops out.
  expect(sent(requests, 'PUT', `/careers/admin/${RICH.id}`).map((r) => r.body)).toEqual([{
    ...pick(RICH),
    title: 'Lead Speech Therapist',
    min_experience_years: null,
    requirements: 'MASLP\n5 years with children',
    is_featured: false,
    status: 'closed',
  }]);
});

test('Delete removes the job and goes back to the list', async ({ browser }, testInfo) => {
  tab = await open(browser, testInfo, 'admin');
  const { page, requests } = tab;
  tab.setApi({ ...LIST_API, [`GET /careers/admin/${RICH.id}`]: RICH, [`DELETE /careers/admin/${RICH.id}`]: {} });
  await page.goto(`/admin/careers/${RICH.id}/edit`);
  await expect(page.getByText('Edit Job', { exact: true })).toBeVisible();
  await deleteJob(page);
  await expect(page.getByText('Job deleted')).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/careers$/);
  expect(sent(requests, 'DELETE', `/careers/admin/${RICH.id}`)).toHaveLength(1);
  expect(sent(requests, 'PUT', `/careers/admin/${RICH.id}`)).toEqual([]);
});
