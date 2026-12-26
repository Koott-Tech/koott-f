// A private file's link at the storage (step 9 of the beta's test day). The link is a key for five
// minutes: it stays in this process, and no error here repeats it.

/** The beta's private bucket at Amazon (koott-b infra/lib/parts.js), over https and nothing else. */
const BUCKET = /^koott-staging-files-\d{12}\.s3\.ap-south-1\.amazonaws\.com$/;

/** The link as a URL, or an error with the reason alone. */
export function storageLink(link, may = (url) => url.protocol === 'https:' && !url.port && BUCKET.test(url.hostname)) {
  let url;
  try { url = new URL(String(link)); } catch { throw new Error('The API did not send the browser on to a file.'); }
  if (url.username || url.password || !may(url)) throw new Error('The file\'s link does not lead to the beta\'s private storage. It was not opened.');
  if (!url.searchParams.get('X-Amz-Signature')) throw new Error('The file\'s link has no signature. It was not opened.');
  return url;
}

export function withoutSignature(url) {
  const bare = new URL(url);
  bare.search = '';
  return bare;
}

/** The last letter of the signature is another one; all else is the same. */
export function withOneLetterChanged(url) {
  const other = new URL(url);
  const signature = other.searchParams.get('X-Amz-Signature');
  // Replaced in the text: written anew by URLSearchParams, the rest could come out changed as well.
  other.search = other.search.replace(signature, signature.slice(0, -1) + (signature.endsWith('0') ? '1' : '0'));
  return other;
}

/** The answer's number, without following it anywhere, without a cookie and without keeping the file. */
export async function statusOf(url, get = fetch) {
  try {
    const answer = await get(url, { redirect: 'manual', signal: AbortSignal.timeout(20_000) });
    await answer.body?.cancel();
    return answer.status;
  } catch { throw new Error('The storage did not answer.'); }
}

/** Point 3 of step 9, in numbers. `wait`: waits 6 minutes; left out, the last one is not asked. */
export async function tryLink(link, { may, wait } = {}) {
  const url = storageLink(link, may);
  const said = { asGiven: await statusOf(url), withoutSignature: await statusOf(withoutSignature(url)), oneLetterChanged: await statusOf(withOneLetterChanged(url)) };
  if (wait) { await wait(); said.afterSixMinutes = await statusOf(url); }
  return said;
}
