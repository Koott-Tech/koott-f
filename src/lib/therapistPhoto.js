/**
 * A therapist's one photo, the same on every page: their picture without its background
 * (public/therapists/cutout), which each place shows on the same grey (--k-neutral-50).
 *
 *   therapistPhoto(therapist)   the photo to draw, '' without one
 *   cutoutOf(url)               the background-free copy of a stored photo, else the url itself
 *
 * koott-b keeps the site's own photos as /therapists/<name>.webp, and the newest therapists'
 * as the live site's Wix address (by its media id below). A photo uploaded by staff has no
 * copy here and is drawn as it is.
 */

const CUTOUTS = new Set([
  'adheeba-beevi-bk', 'akash-mohan', 'aswathy-sampath', 'athulya-o', 'ayisha-nejili', 'dr-aswathi-usha-raman',
  'dr-aswathy-balan', 'dr-athullya-nair', 'dr-gayathri-vijayalakshmi', 'dr-sangeetha-o-s-1', 'dr-thaniya-k-leela',
  'fathima-hiba', 'fathima-liana', 'irene-mariam', 'jalita-james', 'jerin-abraham-k', 'madhuri-anil-pawar', 'midhun-ramesh',
  'neeraja-s-mahesh', 'nikita-elizabeth-roy', 'nisha-p-joy', 'pameela-ajithkumar', 'prijitha', 'r-arun', 'ranina-najeeb',
  'renima-k-prema', 'shuhaima-katti', 'sonu-joseph', 'soumyata-pc', 'sreelakshmi-n', 'sreerag-babu', 'swathi-t-o',
  'thejaswini-m-r', 'thresiamma-g', 'zuhana-r-iqbal',
]);
const WIX = {
  '624142_4a5eb1cf3e89448b8d38e00684f1715a': 'madhuri-anil-pawar',
  '624142_0cbd8ce0093c4cebaf1eefcb64141a0c': 'neeraja-s-mahesh',
  '624142_8e1c93b782324718bbb526fac534aab3': 'renima-k-prema',
};

export function cutoutOf(url) {
  if (typeof url !== 'string' || !url) return '';
  const name = /^\/therapists\/([^/]+)\.webp$/.exec(url)?.[1] ?? WIX[/(624142_[0-9a-f]{32})/.exec(url)?.[1]];
  return CUTOUTS.has(name) ? `/therapists/cutout/${name}.webp` : url;
}

export const therapistPhoto = (t) => cutoutOf(t?.cover_image_url || t?.profile_picture_url || t?.profile_image || '');
