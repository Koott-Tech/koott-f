/** @jest-environment node */
// Story 8.3: the smaller sizes of our own pictures come from Next's resizer. Every address made
// here is put to the resizer's own check, with the settings of next.config.mjs.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { ImageOptimizerCache } from 'next/dist/server/image-optimizer';
import { imageConfigDefault } from 'next/dist/shared/lib/image-config';
import { canResize, sizedImage, sizedImg } from '@/lib/imageSize';

const SITE_IMAGES = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e',
  "const m = await import('./next.config.mjs'); console.log(JSON.stringify(m.default('phase-production-build').images));"], {
  cwd: path.resolve(__dirname, '../../..'),
  env: { PATH: process.env.PATH, NODE_ENV: 'production', NEXT_PUBLIC_API_URL: 'https://api.koott.test/api' },
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'pipe'],
}));
// localPatterns: what Next sets when the config has none (server/config.js): no query string.
const images = { ...imageConfigDefault, localPatterns: [{ pathname: '**', search: '' }], ...SITE_IMAGES };
const answer = (address) => ImageOptimizerCache.validateParams({ headers: { accept: 'image/webp' } }, Object.fromEntries(new URL(address, 'http://n').searchParams), { images }, false);
const addressesOf = (img) => img.srcSet.split(', ').map((s) => s.split(' '));

const OWN = '/api/images/blog-images/wix-backup/a_b-mv2.png';

// The widths the pages ask for: KoottHome, TherapistProfile, ArticleHero, EditorsPickCard, PostList.
it.each([
  [[445, 668, 890], [640, 1080]], [[400, 640, 800], [384, 640, 828]], [[80, 160, 240], [96, 256]], [[30, 60, 90], [32, 64, 96]],
  [[402, 804, 1206, 1536], [384, 828, 1200, 1920]], [[400, 800, 1200], [384, 828, 1200]], [[88, 176, 264], [96, 256]],
])('asked for %j, our picture comes in %j, and the resizer takes each', (asked, widths) => {
  const img = sizedImg(OWN, asked, '50vw');
  const list = addressesOf(img);
  expect(list.map(([, w]) => w)).toEqual(widths.map((w) => `${w}w`));
  list.forEach(([address], i) => expect(answer(address)).toMatchObject({ href: OWN, isAbsolute: false, width: widths[i], quality: 75, mimeType: 'image/webp' }));
  expect(img).toMatchObject({ src: list.at(-1)[0], sizes: '50vw' });
});

it('an old address of our own file, and one with a space, is asked for on this site', () => {
  for (const old of ['https://www.koott.in/api/images/blog-images/a%20b.png', 'https://abc.supabase.co/storage/v1/object/public/blog-images/a%20b.png?token=1']) {
    expect(answer(sizedImage(old, 400)).href).toMatch(/^\/api\/images\/blog-images\/a(%20| )b\.png$/);
    expect(sizedImage(old, 400)).not.toContain(' ');
  }
});

it.each([
  '/api/images/blog-images/a.svg', '/api/images/blog-images/a.GIF', `${OWN}?v=1`, '/design/about/story-1.webp', 'https://elsewhere.test/a.png', '', null, undefined,
])('%s is left as it is', (src) => {
  expect(canResize(src)).toBe(false);
  expect(sizedImage(src, 400)).toBe(src);
  expect(sizedImg(src, [400], '50vw')).toEqual({ src });
});

it('Unsplash resizes by its own parameters', () => {
  const img = sizedImg('https://images.unsplash.com/photo-1?w=2000', [800, 445], '50vw');
  expect(img.srcSet).toBe('https://images.unsplash.com/photo-1?w=445&q=75&auto=format 445w, https://images.unsplash.com/photo-1?w=800&q=75&auto=format 800w');
});
