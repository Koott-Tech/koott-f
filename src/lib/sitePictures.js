/**
 * The pictures that came with the pages from koott.in, on the site's own address (story 8.3).
 *
 *   photo: sitePicture('624142_9e59…~mv2.webp')   → '/api/images/…'
 *
 * A page names a picture by the file name it had in Wix. data/ownPictures.json says where our
 * copy is; koott-b's import writes that list, scripts/own-pictures.mjs keeps the part the code
 * needs. A name that is not in the list stops the build, so no page can ship without its picture.
 */
import OWN_PICTURES from '@/data/ownPictures.json';

/** Our copy's path on this site. @param {string} name  the file name in Wix, with ~ (not %7E) */
export function sitePicture(name) {
  const own = OWN_PICTURES[name];
  if (!own) throw new Error(`No own copy of the picture ${name}: add it with scripts/own-pictures.mjs (src/data/ownPictures.json)`);
  return own.path;
}

const WIX = /^https?:\/\/static\.wixstatic\.com\/media\/([^/?#]+)/i;

/**
 * For words and pictures staff saved while the built-in ones still had Wix addresses: any text
 * in `value` that is the Wix address of a listed picture becomes our copy's path. Everything
 * else stays as it is.
 */
export function withOwnPictures(value) {
  if (typeof value === 'string') return OWN_PICTURES[value.match(WIX)?.[1].replace(/%7E/gi, '~')]?.path ?? value;
  if (Array.isArray(value)) return value.map(withOwnPictures);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, withOwnPictures(v)]));
  return value;
}
