// Step 9 of the beta's test day, points 1 to 4: who may open a private file, and for how long its link
// at the storage works. No link is printed: a failure names the number that came. Point 5 is by hand.
import { tryLink } from './link.mjs';
import { PNG, as, expect, notChecked, openFile, settings, test } from './world.mjs';
import { isLocal } from './settings.mjs';

const { local, fileWait } = settings;
/** On this Mac the storage is a stand-in; everywhere else only the beta's own bucket will do. */
const rules = local ? { may: (url) => isLocal(url.hostname) } : {};
const SIX_MINUTES = 6 * 60_000;

async function checkLink(link, wait) {
  let said;
  try { said = await tryLink(link, { ...rules, wait }); } catch (error) {
    if (!local) throw error;
    notChecked('the link at the storage: this stack\'s stand-in makes none.');
    return;
  }
  expect(said.asGiven, 'the link as it is').toBe(200);
  expect(said.oneLetterChanged, 'one letter of the signature changed').toBe(403);
  if (local) notChecked(`the link without its signature (${said.withoutSignature} here): LocalStack does not keep a bucket private.`);
  else expect(said.withoutSignature, 'the link without its signature').toBe(403);
  if (wait) expect(said.afterSixMinutes, 'the link after 6 minutes').toBe(403);
}

test('5. a payment proof: finance and admin open it, a visitor and marketing do not', async () => {
  if (fileWait) test.setTimeout(SIX_MINUTES + 120_000);
  const form = new FormData();
  form.set('bucket', 'manual-bookings');
  form.set('file', new Blob([PNG], { type: 'image/png' }), 'made-up-proof.png');
  // The door the booking form itself uses.
  const { url } = await as('admin', 'POST', '/admin/upload/image', form);

  expect((await openFile('', url)).status, 'signed out').toBe(401);
  expect((await openFile('marketing', url)).status, 'marketing').toBe(403);
  expect((await openFile('therapist', url)).status, 'a therapist').toBe(403);
  expect((await openFile('finance', url)).status, 'finance').toBe(302);
  const mine = await openFile('admin', url);
  expect(mine.status, 'admin').toBe(302);
  await checkLink(mine.link, fileWait ? () => new Promise((go) => { setTimeout(go, SIX_MINUTES); }) : undefined);
  if (!fileWait) notChecked('the link after 6 minutes. Run again with BETA_FILE_WAIT=1');
});

test("5. a therapist's file: this therapist opens it, the other one does not", async () => {
  const { sessions } = await as('therapist', 'GET', '/psychologists/sessions?limit=200');
  const path = sessions.map((s) => /\/api\/files\/session-attachments\/[\w.-]+/.exec(JSON.stringify(s))?.[0]).find(Boolean);
  expect(Boolean(path), 'a session with a file. Run 2-therapist first').toBe(true);
  expect((await openFile('', path)).status, 'signed out').toBe(401);
  expect((await openFile('marketing', path)).status, 'marketing').toBe(403);
  // Not 403: koott-b does not tell the other therapist that the file is there.
  expect((await openFile('otherTherapist', path)).status, 'the other therapist').toBe(404);
  const own = await openFile('therapist', path);
  expect(own.status, 'this therapist').toBe(302);
  await checkLink(own.link);
});
