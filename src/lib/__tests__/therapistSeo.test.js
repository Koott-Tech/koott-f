// Story 15.1, req 4: a therapist page's own metadata and structured data, and
// which record a koott.in /service-page/<slug> URL opens.
import { findBySlug, profileSlug, redirectSlug } from '@/lib/therapistSlug';
import { findTherapistBySlug, therapistSlugExists } from '@/lib/therapistLookup';
import { therapistJsonLd, therapistMetadata, therapistSeo } from '@/lib/therapistSeo';
import { THERAPIST_SEO } from '@/data/therapistSeo';

import { createMockApi } from '../../../e2e/support/mock/api.mjs';
import { REAL_THERAPIST_NAMES, recordFor } from '../../../e2e/support/mock/fixtures/realTherapistNames.mjs';
import { LIVE_SLUGS, SEO_THERAPISTS, seoTherapistBySlug } from '../../../e2e/support/mock/fixtures/seoTherapists.mjs';

const t = (first, last, extra = {}) => ({ first_name: first, last_name: last, ...extra });
const LIST = [
  t('Dr. Aswathi Usha', 'Raman'),
  t('Dr. Sangeetha O', 'S'),
  t('Irene', 'Cherian'),
  t('Renima K', 'Prema'),
  t('Meera', 'Nair'),
];

/** Every live /service-page slug → the person it must open (null: not in the public list). */
const EXPECTED = {
  'adheeba-beevi-bk': 'Adheeba Beevi BK',
  'akash-mohan': 'Akash Mohan',
  'aswathy-sampath': 'Aswathy Sampath',
  'athulya-o': 'Athulya O',
  'ayisha-nejili': 'Ayisha Nejili',
  'dr-aswathi-usha-raman': 'Dr. Aswathi Usha Raman',
  'dr-aswathy-balan': 'Dr. Aswathy Balan',
  'dr-athullya-nair': 'Dr. Athullya Nair',
  'dr-gayathri-vijayalakshmi': 'Dr. Gayathri V',
  'dr-sangeetha-o-s-1': 'Dr. Sangeetha O S',
  'dr-thaniya-k-leela': 'Dr. Thaniya K Leela',
  'fathima-hiba': 'Fathima Hiba',
  'fathima-liana': 'Liana Sameer',
  'irene-mariam': 'Irene Cherian',
  'jalita-james': 'Jalita James',
  'jerin-abraham-k': 'Jerin Abraham K',
  'midhun-ramesh': 'Midhun Ramesh',
  'neeraja-s-mahesh': null,
  'nikita-elizabeth-roy': 'Nikita Elizabeth Roy',
  'nisha-p-joy': 'Nisha P Joy',
  'pameela-ajithkumar': 'Pameela Ajithkumar',
  prijitha: 'Prijitha ',
  'r-arun': 'R Arun',
  'ranina-najeeb': 'Ranina Najeeb',
  'renima-k-prema-1': null,
  'shuhaima-katti': 'Shuhaima Hanna Katti',
  'sonu-joseph': 'Sonu Joseph',
  'soumyata-pc': 'Soumyata PC',
  'sreelakshmi-n': 'Sreelakshmi N',
  'sreerag-babu': 'Sreerag Babu',
  'swathi-t-o': 'Swathi TO',
  'thejaswini-m-r': 'Thejaswini M R',
  'thresiamma-g': 'Thresiamma G',
  'zuhana-r-iqbal': 'Zuhana R Iqbal',
};
const NOT_LISTED = { 'neeraja-s-mahesh': 'Neeraja S Mahesh', 'renima-k-prema-1': 'Renima K Prema' };
const NON_LIVE = ['aswathy-balan', 'zzz-nobody-here', 'irene-cherian', 'fathima-someone', 'dr-unknown-person', 'renima-k-prema'];

/** Live pages newer than the code's own copy (data/therapistSeo.js, 8 Dec): koott-b's backup alone has them. */
const NEW_ON_LIVE = { 'madhuri-anil-pawar': 'Madhuri Anil Pawar' };

it('covers exactly the 34 live therapist URLs of 8 December, and those new on the live site since', () => {
  expect(Object.keys(EXPECTED).sort()).toEqual(Object.keys(THERAPIST_SEO).sort());
  expect(Object.keys(LIVE_SLUGS).sort()).toEqual([...Object.keys(THERAPIST_SEO), ...Object.keys(NEW_ON_LIVE)].sort());
});

describe('a therapist new on the live site (story 8.2): the page answers, booking is off', () => {
  it.each(Object.entries(NEW_ON_LIVE))('/service-page/%s', (slug, person) => {
    const row = seoTherapistBySlug(slug);
    expect(row).toMatchObject({ name: person, bookable: false });
    // The live page's own title and description, from koott-b's backup.
    expect(therapistSeo(slug, row)).toMatchObject({ title: row.seo_title, description: row.seo_description, canonical: `/service-page/${slug}` });
    expect(row.seo_title).toMatch(/Koott$/);
    // Not in the therapist list, so no card, no sitemap entry and no booking link.
    expect(SEO_THERAPISTS.map((x) => x.name)).not.toContain(person);
    // Only the SEO check's mock knows them; the gate's and the journeys' does not.
    const url = `/api/public/psychologists/by-slug/${slug}`;
    expect(createMockApi({ mode: 'seo' }).handle({ url }).status).toBe(200);
    expect(createMockApi().handle({ url }).status).toBe(404);
  });
});

describe('findBySlug, list records carrying their stored slug (koott-b 0041)', () => {
  // No `known` map: the stored slug alone must open the right person.
  it.each(Object.entries(EXPECTED))('/service-page/%s opens %p', (slug, person) => {
    expect(findBySlug(SEO_THERAPISTS, slug, { known: {} })?.name ?? null).toBe(person);
  });

  it('opens by the name only for a row with no stored slug (Rahul Nair, Vishnu Prasad)', () => {
    expect(findBySlug(SEO_THERAPISTS, 'rahul-nair', { known: {} }).name).toBe('Rahul Nair');
    expect(findBySlug(SEO_THERAPISTS, 'vishnu-prasad', { known: {} }).name).toBe('Vishnu Prasad');
  });

  it('is case-insensitive', () => {
    expect(findBySlug(SEO_THERAPISTS, 'Irene-Mariam', { known: {} }).name).toBe('Irene Cherian');
  });

  it.each(NON_LIVE)('finds nobody for the non-live slug %s', (slug) => {
    expect(findBySlug(SEO_THERAPISTS, slug)).toBe(null);
  });
});

describe('findBySlug, TEMPORARY fallback for a list with no stored slug (demo, production before 0041)', () => {
  const OLD = REAL_THERAPIST_NAMES.map(recordFor);

  it.each(Object.entries(EXPECTED))('/service-page/%s opens %p', (slug, person) => {
    expect(findBySlug(OLD, slug)?.name ?? null).toBe(person);
  });

  it.each(NON_LIVE)('finds nobody for the non-live slug %s', (slug) => {
    expect(findBySlug(OLD, slug)).toBe(null);
  });

  // Production before 0041: each person answers only at the live slug; their
  // name slug is not a second 200 page claiming to be canonical.
  const MOVED = {
    'irene-cherian': 'irene-mariam',
    'liana-sameer': 'fathima-liana',
    'dr-gayathri-v': 'dr-gayathri-vijayalakshmi',
    'dr-sangeetha-o-s': 'dr-sangeetha-o-s-1',
    'shuhaima-hanna-katti': 'shuhaima-katti',
    'swathi-to': 'swathi-t-o',
  };
  it.each(Object.entries(MOVED))('the name slug %s opens no one and moves to %s', (from, to) => {
    expect(findBySlug(OLD, from)).toBe(null);
    expect(redirectSlug(OLD, from)).toBe(to);
    expect(findBySlug(OLD, to)).not.toBe(null);
  });

  it.each(Object.entries(MOVED))('%s still moves to %s when the name is spelled another way, and only while somebody has that page', (from, to) => {
    const renamed = [{ first_name: 'Another', last_name: 'Spelling', name: 'Another Spelling', slug: to }];
    expect(redirectSlug(renamed, from)).toBe(to);
    expect(redirectSlug([], from)).toBe(null);
    // Somebody who has the old address as their own keeps it.
    expect(findBySlug([...renamed, { first_name: 'New', last_name: 'Person', slug: from }], from)).toMatchObject({ slug: from });
  });

  it('profileSlug gives every listed person with a live page that live slug', () => {
    const live = Object.entries(EXPECTED).filter(([, p]) => p).map(([slug]) => slug).sort();
    const linked = OLD.map(profileSlug).filter((x) => Object.hasOwn(EXPECTED, x)).sort();
    expect(linked).toEqual(live);
    for (const from of Object.keys(MOVED)) expect(OLD.map(profileSlug)).not.toContain(from);
  });

  it('matches the name slug, then the live URL’s person, nothing looser', () => {
    expect(findBySlug(LIST, 'meera-nair')).toBe(LIST[4]);
    expect(findBySlug(LIST, 'irene-mariam')).toBe(LIST[2]);
    expect(findBySlug(LIST, 'dr-sangeetha-o-s-1')).toBe(LIST[1]);
    expect(findBySlug(LIST, 'meera-k-nair', { known: {} })).toBe(null);
    expect(findBySlug(LIST, 'sangeetha-o-s', { known: {} })).toBe(null);
  });

  it('finds nothing for an empty slug or list', () => {
    expect(findBySlug(LIST, '')).toBe(null);
    expect(findBySlug(null, 'meera-nair')).toBe(null);
  });
});

describe('redirectSlug: an old name-slug link moves to the stored slug', () => {
  it('irene-cherian -> irene-mariam in the SEO mock list', () => {
    expect(findBySlug(SEO_THERAPISTS, 'irene-cherian')).toBeNull();
    expect(redirectSlug(SEO_THERAPISTS, 'irene-cherian')).toBe('irene-mariam');
    expect(redirectSlug(SEO_THERAPISTS, 'Irene-Cherian')).toBe('irene-mariam');
  });
  it('no redirect for the stored slug itself, an unknown slug, or a near name', () => {
    expect(redirectSlug(SEO_THERAPISTS, 'irene-mariam')).toBeNull();
    expect(redirectSlug(SEO_THERAPISTS, 'zzz-nobody-here')).toBeNull();
    expect(redirectSlug(SEO_THERAPISTS, 'aswathy-balan')).toBeNull();
    expect(redirectSlug(SEO_THERAPISTS, '')).toBeNull();
  });
  it('a record with neither a stored nor a live slug never redirects', () => {
    const list = [{ first_name: 'Ann', last_name: 'Lee' }];
    expect(redirectSlug(list, 'ann-lee')).toBeNull();
    expect(redirectSlug(null, 'ann-lee')).toBeNull();
  });
  it('TEMPORARY: a record without a stored slug moves to its live slug; a stored slug wins', () => {
    expect(redirectSlug([{ first_name: 'Irene', last_name: 'Cherian' }], 'irene-cherian')).toBe('irene-mariam');
    expect(redirectSlug([{ first_name: 'Irene', last_name: 'Cherian' }], 'irene-cherian', { known: {} })).toBeNull();
    expect(redirectSlug([{ first_name: 'Irene', last_name: 'Cherian', slug: 'irene-c' }], 'irene-cherian')).toBe('irene-c');
  });
});

describe('findTherapistBySlug (by-slug endpoint, then the list)', () => {
  const realFetch = global.fetch;
  const json = (status, body) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });
  /** A backend: `bySlug` answers by-slug (null = 404), `list` the public list (null = 500). */
  const backend = ({ bySlug, list }) => jest.fn((url) => {
    const m = String(url).match(/\/public\/psychologists\/by-slug\/([^/?]+)/);
    if (m) {
      if (bySlug === 'down') return Promise.reject(new Error('down'));
      const rec = bySlug ? bySlug(decodeURIComponent(m[1])) : null;
      return rec ? json(200, { success: true, data: { psychologist: rec } }) : json(404, { success: false, error: 'Psychologist not found' });
    }
    if (/\/public\/psychologists$/.test(String(url))) {
      return list ? json(200, { success: true, data: { psychologists: list } }) : json(500, {});
    }
    return json(404, {});
  });
  afterEach(() => { global.fetch = realFetch; });

  it.each(Object.entries(EXPECTED))('by-slug: /service-page/%s opens %p (or the not-listed person)', async (slug, person) => {
    global.fetch = backend({ bySlug: seoTherapistBySlug, list: SEO_THERAPISTS });
    const hit = await findTherapistBySlug(slug);
    expect(hit.name).toBe(person ?? NOT_LISTED[slug]);
    expect(hit.bookable).toBe(person !== null);
    expect(hit.seo_title).toBeTruthy();
  });

  it.each(['aswathy-balan', 'zzz-nobody-here'])('%s is not found (a 404)', async (slug) => {
    global.fetch = backend({ bySlug: seoTherapistBySlug, list: SEO_THERAPISTS });
    expect(await findTherapistBySlug(slug)).toBe(null);
  });

  it('falls back to the list when by-slug 404s (a backend without 0041)', async () => {
    global.fetch = backend({ bySlug: null, list: REAL_THERAPIST_NAMES.map(recordFor) });
    expect((await findTherapistBySlug('irene-mariam')).name).toBe('Irene Cherian');
    expect(await findTherapistBySlug('neeraja-s-mahesh')).toBe(null);
    expect(await findTherapistBySlug('aswathy-balan')).toBe(null);
  });

  it('answers undefined (the page throws, ISR keeps the last good copy) when nothing can be read', async () => {
    global.fetch = backend({ bySlug: 'down', list: null });
    expect(await findTherapistBySlug('irene-mariam')).toBe(undefined);
  });

  it('answers undefined, not null, when by-slug failed and the list has no match (maybe a not-listed person)', async () => {
    global.fetch = backend({ bySlug: 'down', list: SEO_THERAPISTS });
    expect(await findTherapistBySlug('neeraja-s-mahesh')).toBe(undefined);
    expect(await findTherapistBySlug('zzz-nobody-here')).toBe(undefined);
  });

  it('answers undefined when by-slug answers 500 and the list has no match', async () => {
    global.fetch = jest.fn((url) => (/by-slug/.test(String(url))
      ? json(500, {})
      : json(200, { success: true, data: { psychologists: SEO_THERAPISTS } })));
    expect(await findTherapistBySlug('renima-k-prema-1')).toBe(undefined);
  });

  it('still finds a listed person from the list when by-slug is down', async () => {
    global.fetch = backend({ bySlug: 'down', list: SEO_THERAPISTS });
    expect((await findTherapistBySlug('irene-mariam')).name).toBe('Irene Cherian');
  });

  it('answers null only when by-slug said 404 and the list has no match', async () => {
    global.fetch = backend({ bySlug: null, list: SEO_THERAPISTS });
    expect(await findTherapistBySlug('zzz-nobody-here')).toBe(null);
    expect(await findTherapistBySlug('irene-cherian')).toBe(null);
  });

  it('/book/<slug> accepts only a listed name slug, so a not-listed therapist cannot be booked', async () => {
    global.fetch = backend({ bySlug: seoTherapistBySlug, list: SEO_THERAPISTS });
    expect(await therapistSlugExists('irene-cherian')).toBe(true);
    expect(await therapistSlugExists('neeraja-s-mahesh')).toBe(false);
    expect(await therapistSlugExists('renima-k-prema')).toBe(false);
    expect(await therapistSlugExists('renima-k-prema-1')).toBe(false);
  });
});

it('profileSlug is the stored slug, else the TEMPORARY live slug, else the name’s', () => {
  expect(profileSlug({ first_name: 'Irene', last_name: 'Cherian', slug: 'irene-mariam' })).toBe('irene-mariam');
  expect(profileSlug({ first_name: 'Irene', last_name: 'Cherian', slug: 'irene-c' })).toBe('irene-c');
  expect(profileSlug({ first_name: 'Irene', last_name: 'Cherian' })).toBe('irene-mariam');
  expect(profileSlug({ name: 'Swathi TO', first_name: 'Swathi', last_name: 'TO' })).toBe('swathi-t-o');
  expect(profileSlug({ first_name: 'Rahul', last_name: 'Nair', slug: null })).toBe('rahul-nair');
});

describe('therapistSeo', () => {
  it('keeps the live title and description for a koott.in therapist URL', () => {
    const s = therapistSeo('irene-mariam', LIST[2]);
    expect(s.title).toBe(THERAPIST_SEO['irene-mariam'].title);
    expect(s.description).toBe(THERAPIST_SEO['irene-mariam'].description);
    expect(s.canonical).toBe('/service-page/irene-mariam');
  });
  it('falls back to "{Name} | Koott" and the short description', () => {
    const s = therapistSeo('meera-nair', t('Meera', 'Nair', { short_description: 'Calm sessions.' }));
    expect(s.title).toBe('Meera Nair | Koott');
    expect(s.description).toBe('Calm sessions.');
  });
  it('lets seo_title / seo_description on the record win', () => {
    const s = therapistSeo('irene-mariam', { ...LIST[2], seo_title: 'T | Koott', seo_description: 'D' });
    expect(s.title).toBe('T | Koott');
    expect(s.description).toBe('D');
  });
  it('every live title names Koott at most once', () => {
    for (const { title } of Object.values(THERAPIST_SEO)) {
      expect((title.match(/\bkoott\b/gi) || []).length).toBeLessThanOrEqual(1);
    }
    expect(Object.keys(THERAPIST_SEO)).toHaveLength(34);
  });
});

describe('therapistMetadata and therapistJsonLd', () => {
  const meera = t('Meera', 'Nair', { designation: 'Clinical Psychologist', cover_image_url: '/avatars/maria-lubin.webp' });

  it('sets an absolute title (no second brand) and the page’s own canonical', () => {
    const m = therapistMetadata('meera-nair', meera);
    expect(m.title).toEqual({ absolute: 'Meera Nair | Koott' });
    expect(m.alternates.canonical).toBe('/service-page/meera-nair');
  });

  it('has Person, Service and ImageObject', () => {
    const ld = therapistJsonLd('meera-nair', meera);
    expect(ld['@graph'].map((n) => n['@type'])).toEqual(['Person', 'Service', 'ImageObject']);
    expect(ld['@graph'][0].name).toBe('Meera Nair');
    expect(ld['@graph'][1].provider['@id']).toBe(ld['@graph'][0]['@id']);
  });
});
