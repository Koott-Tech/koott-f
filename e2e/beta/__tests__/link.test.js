/** @jest-environment node */
// The link at the storage, against a made-up storage that keeps Amazon's rules.
import { storageLink, tryLink, withOneLetterChanged, withoutSignature } from '../link.mjs';

const SIGNATURE = `${'ab12'.repeat(15)}cde0`;
const HOST = 'koott-staging-files-000000000000.s3.ap-south-1.amazonaws.com';
const LINK = `https://${HOST}/manual-bookings/x.png?X-Amz-Credential=a%2Fb&X-Amz-Expires=300&X-Amz-Signature=${SIGNATURE}&x-id=GetObject`;

afterEach(() => jest.restoreAllMocks());

test('200 as it is, 403 without the signature, with one letter changed, and later', async () => {
  let late = false;
  const asked = jest.spyOn(global, 'fetch').mockImplementation(async (url, how) => {
    expect(how.redirect).toBe('manual');
    expect(how.headers).toBeUndefined(); // no cookie, no password
    return new Response('x', { status: !late && String(url) === LINK ? 200 : 403 });
  });
  expect(await tryLink(LINK, { wait: async () => { late = true; } })).toEqual({ asGiven: 200, withoutSignature: 403, oneLetterChanged: 403, afterSixMinutes: 403 });
  expect(asked).toHaveBeenCalledTimes(4);
  late = false;
  expect(await tryLink(LINK)).not.toHaveProperty('afterSixMinutes');
});

test('one letter only is another one', () => {
  const url = new URL(LINK);
  expect(withoutSignature(url).href).toBe(`https://${HOST}/manual-bookings/x.png`);
  expect(withOneLetterChanged(url).href).toBe(LINK.replace(SIGNATURE, `${SIGNATURE.slice(0, -1)}1`));
  expect(url.href).toBe(LINK);
});

test.each([
  undefined, '', '/api/files/x', LINK.replace('https:', 'http:'), LINK.replace(HOST, `${HOST}.example.com`), LINK.replace(HOST, 'koott-production-files-000000000000.s3.ap-south-1.amazonaws.com'),
  LINK.replace(HOST, 'abc.supabase.co'), LINK.replace(HOST, `${HOST}:8443`), LINK.replace('https://', 'https://a:b@'), LINK.replace(/X-Amz-Signature=\w+/, 'x=1'),
])('any other address is not opened, nor repeated: %s', async (link) => {
  const asked = jest.spyOn(global, 'fetch');
  await expect(tryLink(link)).rejects.toThrow(/not opened|did not send/);
  expect(asked).not.toHaveBeenCalled();
  try { storageLink(link); } catch (error) { expect(error.message).not.toMatch(/https?:|X-Amz/); }
});

test('an error of the network says nothing of the link', async () => {
  jest.spyOn(global, 'fetch').mockRejectedValue(new Error(`failed: ${LINK}`));
  await expect(tryLink(LINK)).rejects.toThrow(/^The storage did not answer\.$/);
});
