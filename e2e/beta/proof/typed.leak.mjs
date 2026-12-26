// Fails on purpose, in the ways that make Playwright repeat a typed value, an address or a cookie.
// proof/search.mjs runs it and looks for them in all that was printed and written. Asks no site.
import { expect, test } from '@playwright/test';

const secret = process.env.DEMO_USERS_PASSWORD;
const site = process.env.SITE_PASSWORD;
const signed = `http://localhost:9/f.png?X-Amz-Signature=${process.env.BETA_PROOF_LINK}`;
const soon = { timeout: 1500 };

test('a password typed into a field that takes none', async ({ page }) => {
  await page.setContent('<input aria-label="Word" readonly>');
  await page.getByLabel('Word').fill(secret, soon);
});
test('a password in a field that is compared', async ({ page }) => {
  await page.setContent('<input aria-label="Word">');
  await page.getByLabel('Word').fill(secret);
  await expect(page.getByLabel('Word')).toHaveValue(`${secret.slice(0, -3)}xyz`, soon);
});
test('a password on the page', async ({ page }) => {
  await page.setContent(`<p>${secret}</p><p>${encodeURIComponent(site)}</p>`);
  await expect(page.locator('body')).toHaveText('nothing', soon);
});
test('a signed link that does not open', async ({ page }) => { await page.goto(signed); });
test('a request with a cookie and the site password', async ({ request }) => {
  await request.get(signed, { headers: { cookie: `koott_session=${process.env.BETA_PROOF_LINK}`, authorization: `Basic ${Buffer.from(`test:${site}`).toString('base64')}` } });
});
test('printed, and thrown', async () => {
  console.log(secret, site, signed, `koott_session=${process.env.BETA_PROOF_LINK}`);
  console.error(JSON.stringify({ secret, site, authorization: `Basic ${Buffer.from(`check:${site}`).toString('base64')}` }));
  process.stderr.write(Buffer.from(secret));
  expect({ secret }).toEqual({ secret: 'other' });
});
