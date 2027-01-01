/** @jest-environment node */
// Story 8.3: the pictures the pages name, on the site's own address, from src/data/ownPictures.json.
import OWN_PICTURES from '@/data/ownPictures.json';
import ABOUT_DEFAULTS from '@/data/aboutContent';
import { ABOUT_V3 } from '@/data/aboutV3';
import { generateMetadata } from '@/app/[conditionSlug]/page';
import { aboutFromStored } from '@/lib/aboutContent';
import { sitePicture, withOwnPictures } from '@/lib/sitePictures';
import { madeUp, namesIn, namesInCode, pick } from '../../../scripts/own-pictures.mjs';

const NAME = '624142_770c616ee8b04b02a2c6849a25a3722f~mv2.webp';
const atWix = (name) => `https://static.wixstatic.com/media/${name}`;

it('the list holds exactly the pictures the code names, each at a path on this site', () => {
  expect(Object.keys(OWN_PICTURES)).toEqual(namesInCode());
  for (const { path } of Object.values(OWN_PICTURES)) expect(path).toMatch(/^\/(?!\/)[^?#\s]+$/);
});

it('a name with no copy of ours stops the page and says which', () => {
  expect(sitePicture(NAME)).toBe(OWN_PICTURES[NAME].path);
  expect(() => sitePicture('new~mv2.png')).toThrow(/new~mv2\.png/);
});

it('each person on About has their own photo: a therapist the one of their profile', () => {
  const people = [];
  const walk = (v) => { if (v?.name && v.photo) people.push([v.name, v.photo.match(/624142_(\w{8})|(?:cutout|koott)\/([\w-]+)/)?.slice(1).find(Boolean)]); if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  walk(ABOUT_V3);
  expect(people).toEqual([
    ['Aswathy Sambath', 'aswathy-sampath'],
    ['Dr. Aswathy Balan', 'dr-aswathy-balan'],
    ['Dr. Thaniya K Leela', 'dr-thaniya-k-leela'],
    ['Faisal Vysam Purath', 'founder'],
    ['Dr. Aswathy Usha Raman', 'dr-aswathi-usha-raman'],
    ['Shuhaima Hanna Katti', 'shuhaima-katti'],
    ['Athulya O', 'athulya-o'],
  ]);
});

describe('scripts/own-pictures.mjs', () => {
  const entry = { path: '/api/images/static-files/site/a-mv2.png', width: 10, height: 5, bytes: 9, type: 'png', sha256: 'x' };
  it('keeps what the code needs of koott-b\'s list, whole, and names what is missing', () => {
    const list = { 'a%7Emv2.png': entry, 'unused~mv2.png': entry, 'bad~mv2.png': { path: 'https://elsewhere.test/a.png' } };
    expect(pick(list, ['a~mv2.png', 'bad~mv2.png', 'gone~mv2.png'])).toEqual({ pictures: { 'a~mv2.png': entry }, missing: ['bad~mv2.png', 'gone~mv2.png'] });
  });
  it('finds names in code, and makes a path up by koott-b\'s rule', () => {
    expect(namesIn('a: sitePicture(\'x~1.png\'), b: sitePicture("y.jpg"), c: mySitePicture(\'z\')')).toEqual(['x~1.png', 'y.jpg']);
    expect(madeUp(['ab12cd_34ef~mv2.webp'])['ab12cd_34ef~mv2.webp'].path).toBe('/api/images/static-files/site/ab12cd_34ef-mv2.webp');
  });
});

it('About saved with the built-in photos\' old addresses still counts as unchanged', () => {
  const old = JSON.parse(JSON.stringify(ABOUT_DEFAULTS), (_, v) => {
    const name = Object.keys(OWN_PICTURES).find((n) => OWN_PICTURES[n].path === v);
    return name ? atWix(name.replace('~', '%7E')) : v;
  });
  expect(JSON.stringify(old)).toContain('wixstatic');
  expect(aboutFromStored(old)).toEqual(ABOUT_V3);
  const other = { photo: atWix('other~mv2.png'), n: 3, list: [null, 'text'] };
  expect(withOwnPictures(other)).toEqual(other);
});

it.each([['anxiety-treatment'], ['selfhelp']])('the share picture of /%s is a full address on the site', async (conditionSlug) => {
  const meta = await generateMetadata({ params: Promise.resolve({ conditionSlug }) });
  const [image] = meta.twitter.images;
  expect(image).toMatch(/^https:\/\/www\.koott\.in\/(?!\/)/);
  expect(Object.values(OWN_PICTURES).map((p) => `https://www.koott.in${p.path}`)).toContain(image);
  expect(meta.openGraph.images[0].url).toBe(image);
});
