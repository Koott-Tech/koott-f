/**
 * Right-sized pictures for a plain <img>, from two places that make the smaller sizes:
 *
 *   · our own pictures (/api/images/…): Next's resizer, /_next/image, as next/image uses it. It
 *     asks /api/images inside this server, with no cookie, and answers WebP where the browser
 *     takes it, never larger than the file. An old address of the same file (koott.in/api/images,
 *     Supabase storage) counts as ours.
 *   · images.unsplash.com: the w / q / auto=format query parameters.
 *   · anything else is returned unchanged: another host, an SVG or GIF, and the pictures in
 *     public/, which are already made for the place they show in.
 *
 * Usage:  <img {...sizedImg(url, [400, 800], '(max-width: 768px) 100vw, 454px')} alt="" />
 */
import { normalizeImageUrl } from './urlNormalizer';

const UNSPLASH = /^https?:\/\/images\.unsplash\.com\//i;
/** A picture of ours the resizer can read. It refuses a query string, and an SVG. */
const OWN = /^\/api\/images\/[^?#]+\.(?:avif|jpe?g|png|webp)$/i;

/** The widths and the quality Next's resizer accepts: next.config.mjs images, else Next's defaults (imageSize.test.js compares). */
const OWN_WIDTHS = [16, 32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840];
const OWN_QUALITY = 75;

/** `src` as a path the resizer can read, or null. */
function ownPath(src) {
  const path = normalizeImageUrl(src);
  return typeof path === 'string' && OWN.test(path) ? path : null;
}

/** The width the resizer makes for a wish of `width`: up to 5% narrower counts as enough (384 for 400). */
const ownWidth = (width) => OWN_WIDTHS.find((w) => w >= width * 0.95) ?? OWN_WIDTHS.at(-1);

export function canResize(src) {
  return typeof src === 'string' && (UNSPLASH.test(src) || ownPath(src) !== null);
}

/** The image at `width` CSS pixels wide (height follows the aspect ratio); our own at the nearest width there is. */
export function sizedImage(src, width) {
  if (!canResize(src)) return src;
  const own = ownPath(src);
  if (own) return `/_next/image?url=${encodeURIComponent(own)}&w=${ownWidth(width)}&q=${OWN_QUALITY}`;
  const u = new URL(src);
  u.searchParams.set('w', String(Math.max(16, Math.round(width))));
  u.searchParams.set('q', '75');
  u.searchParams.set('auto', 'format');
  return u.toString();
}

/** src / srcSet / sizes for an <img>; plain src when the host can't resize. */
export function sizedImg(src, widths, sizes) {
  if (!canResize(src)) return { src };
  const wanted = ownPath(src) ? widths.map(ownWidth) : widths;
  const list = [...new Set(wanted)].sort((a, b) => a - b);
  return {
    src: sizedImage(src, list[list.length - 1]),
    srcSet: list.map((w) => `${sizedImage(src, w)} ${w}w`).join(', '),
    sizes,
  };
}
