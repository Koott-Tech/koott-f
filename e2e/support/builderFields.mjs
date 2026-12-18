// The page builders' fields, found by the words on screen (story 16.3c): the
// Better Parenting and Assessment page builders open one section editor at a
// time ("Page Elements" → "Edit Hero Section"), and a section's list rows each
// carry a heading ("Benefit 2", "FAQ 1"). A field is the first control after
// its label that follows such a heading, so one helper reads both today's
// builder (plain labels and native selects) and the BoardUI one.

import { expect } from '@playwright/test';

const MAIN = 'main#admin-main';
/** A string as an XPath literal (one with double quotes goes in single quotes, or concat() when it has both). */
const lit = (s) => {
  if (!s.includes('"')) return `"${s}"`;
  if (!s.includes("'")) return `'${s}'`;
  return `concat(${s.split('"').map((part) => `"${part}"`).join(`, '"', `)})`;
};

/** A heading in the builder, by its exact words (a section editor's, or a list row's). */
export const heading = (page, name) => page.locator(MAIN).getByRole('heading', { name, exact: true }).first();

/** The control that follows the `nth` label `label` after `anchor` (a heading); the first by default. */
export const fieldAfter = (anchor, label, nth = 1) => anchor.locator(
  `xpath=following::*[self::label or @data-label][normalize-space()=${lit(label)}][${nth}]`
  + '/following::*[self::input[not(@type="file") and not(@type="hidden")] or self::textarea or self::select or self::button][1]',
);

/** The file input of the first image field labelled `label` after `anchor`. */
export const fileAfter = (anchor, label) => anchor.locator(
  `xpath=following::*[self::label or @data-label or self::span][normalize-space()=${lit(label)}][1]/following::input[@type="file"][1]`,
);

/** The first button whose words are `name` after `anchor` (a row's Remove). */
export const buttonAfter = (anchor, name) => anchor.locator(`xpath=following::button[normalize-space()=${lit(name)}][1]`);

/** The option a select shows (a native one, or BoardUI's button). */
export const shown = (control) => control.evaluate((el) => (el.tagName === 'SELECT' ? el.selectedOptions[0]?.text : el.textContent).trim());

/** Pick an option of a select (a native one, or BoardUI's select that opens a list). */
export async function choose(page, control, option) {
  if ((await control.evaluate((el) => el.tagName)) === 'SELECT') {
    await control.selectOption({ label: option });
  } else {
    // BoardUI's list closes when the panel scrolls under it (a picture just
    // uploaded above can still be settling), so open it again until the pick lands.
    await expect(async () => {
      if (!(await page.getByRole('listbox').isVisible())) await control.click();
      await page.getByRole('option', { name: option, exact: true }).click({ timeout: 2000 });
    }).toPass({ timeout: 15000 });
  }
  await expect.poll(() => shown(control)).toBe(option);
}

/** Open a section editor from the panel's Page Elements list (the button's words end with the section's name). */
export async function openSection(page, button, title) {
  await page.locator(MAIN).getByRole('button', { name: new RegExp(`${button.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }).first().click();
  await expect(heading(page, title)).toBeVisible();
  return heading(page, title);
}

/** Close the open section editor (back to Basic Settings and Page Elements). */
export async function closeSection(page) {
  await page.locator(MAIN).getByRole('button', { name: 'Close Editor', exact: true }).click();
  await expect(heading(page, 'Page Elements')).toBeVisible();
}

/**
 * A message the builder shows: today's builders call alert(), the rebuilt ones
 * a toast with the same words. `dialogs` is the list watchDialogs keeps.
 */
export async function expectMessage(page, dialogs, text) {
  await expect.poll(async () => dialogs.includes(text) || (await page.getByText(text, { exact: true }).count()) > 0).toBe(true);
}

/** Accept every browser dialog and keep its words. */
export function watchDialogs(page) {
  const dialogs = [];
  page.on('dialog', async (d) => {
    dialogs.push(d.message());
    await d.accept();
  });
  return dialogs;
}

/** A tiny PNG to upload. */
export const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

/** Upload a picture through the image field `label` after `anchor`, and wait for its preview. */
export async function upload(page, anchor, label, name, url) {
  await fileAfter(anchor, label).setInputFiles({ name, mimeType: 'image/png', buffer: PNG });
  await expect(page.locator(MAIN).getByText(`Current URL: ${url}`, { exact: true }).first()).toBeVisible();
}

/** Answers POST /counselling/admin/upload-image with each URL in turn. */
export function uploadAnswers(urls) {
  let n = 0;
  return () => ({ url: urls[Math.min(n++, urls.length - 1)] });
}
