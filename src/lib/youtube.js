/**
 * YouTube's pictures from Koott's own address (story 6.2): the browser asks this site's
 * picture service, and our server fetches the picture, so YouTube learns nothing about who
 * reads the page until they tap a video. The host is in images.remotePatterns
 * (next.config.mjs).
 */

const YT = [
  /youtube\.com\/shorts\/([^&\n?#/]+)/,
  /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
  /youtube\.com\/watch\?.*v=([^&\n?#]+)/,
];

/** The YouTube video id of a link, or null. */
export function youTubeId(url) {
  for (const re of YT) {
    const m = String(url || '').match(re);
    if (m) return m[1];
  }
  return null;
}

/** A video's still at YouTube, for next/image. `maxresdefault` is missing for some videos, `hqdefault` never. */
export const youTubeStill = (id, size = 'maxresdefault') => `https://i.ytimg.com/vi/${encodeURIComponent(id)}/${size}.jpg`;

const PICTURE = /^(?:https?:)?\/\/(?:img\.youtube\.com|i\d*\.ytimg\.com)(\/[^?#]+)/i;

/** A picture's address for a plain <img> or poster: one kept at YouTube becomes ours, any other stays. */
export function ownPicture(src) {
  const path = String(src || '').match(PICTURE)?.[1];
  // 1200 and 75 are a width and quality next/image offers; it never enlarges a picture.
  return path ? `/_next/image?url=${encodeURIComponent(`https://i.ytimg.com${path}`)}&w=1200&q=75` : src;
}
