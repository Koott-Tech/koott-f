// Story 15.1, req 4: a therapist page's own metadata and structured data, and
// which record a koott.in /service-page/<slug> URL opens.
import { findBySlug } from '@/lib/therapistSlug';
import { therapistJsonLd, therapistMetadata, therapistSeo } from '@/lib/therapistSeo';
import { THERAPIST_SEO } from '@/data/therapistSeo';

import { REAL_THERAPIST_NAMES, recordFor } from '../../../e2e/support/mock/fixtures/realTherapistNames.mjs';
import { LIVE_ONLY_NAMES, SEO_THERAPISTS } from '../../../e2e/support/mock/fixtures/seoTherapists.mjs';
import { therapistSlug } from '@/lib/therapistSlug';

const t = (first, last, extra = {}) => ({ first_name: first, last_name: last, ...extra });
const LIST = [
  t('Dr. Aswathi Usha', 'Raman'),
  t('Dr. Sangeetha O', 'S'),
  t('Irene', 'Cherian'),
  t('Renima K', 'Prema'),
  t('Meera', 'Nair'),
];

/** Every live /service-page slug → the person it must open in the local list (null: not there). */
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
  koottukaari: null,
  'koottukaari-1': null,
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

describe('findBySlug against the local therapist list', () => {
  const REAL = REAL_THERAPIST_NAMES.map(recordFor);

  it('covers exactly the 36 live therapist URLs', () => {
    expect(Object.keys(EXPECTED).sort()).toEqual(Object.keys(THERAPIST_SEO).sort());
  });

  it.each(Object.entries(EXPECTED))('/service-page/%s opens %p', (slug, person) => {
    expect(findBySlug(REAL, slug)?.name ?? null).toBe(person);
  });

  it('opens Dr. Aswathy Balan for /service-page/aswathy-balan, not Aswathy Sampath', () => {
    expect(findBySlug(REAL, 'aswathy-balan').name).toBe('Dr. Aswathy Balan');
  });

  it('finds nobody for an ambiguous first name or an unknown slug', () => {
    expect(findBySlug(REAL, 'fathima-someone').name).toBe('Fathima Hiba'); // the only Fathima here
    expect(findBySlug(REAL, 'aswathy-someone')).toBe(null);
    expect(findBySlug(REAL, 'zzz-nobody-here')).toBe(null);
  });

  it("agrees with the SEO mock: the same person, and the live-only four are the mock's", () => {
    for (const [slug, person] of Object.entries(EXPECTED)) {
      const hit = findBySlug(SEO_THERAPISTS, slug);
      expect(hit).not.toBe(null);
      if (person) expect(hit.name).toBe(person);
      else expect(LIVE_ONLY_NAMES.map((n) => therapistSlug(recordFor(n)))).toContain(therapistSlug(hit));
    }
  });
});

describe('findBySlug', () => {
  it('matches the name slug, then the known person, then without a Wix "-1"', () => {
    expect(findBySlug(LIST, 'meera-nair')).toBe(LIST[4]);
    expect(findBySlug(LIST, 'irene-mariam')).toBe(LIST[2]);
    expect(findBySlug(LIST, 'renima-k-prema-1')).toBe(LIST[3]);
  });
  it('does not open the first doctor for another "dr-" slug', () => {
    expect(findBySlug(LIST, 'dr-sangeetha-o-s-1')).toBe(LIST[1]);
    expect(findBySlug(LIST, 'dr-unknown-person')).toBe(null);
  });
  it('opens a first name only when one record has it', () => {
    expect(findBySlug(LIST, 'meera-k-nair', { known: {} })).toBe(LIST[4]);
    expect(findBySlug([...LIST, t('Meera', 'Das')], 'meera-k-nair', { known: {} })).toBe(null);
  });
  it('is exact only when not loose (the booking page)', () => {
    expect(findBySlug(LIST, 'irene-mariam', { loose: false })).toBe(null);
    expect(findBySlug(LIST, 'meera-nair', { loose: false })).toBe(LIST[4]);
  });
  it('finds nothing for an empty slug or list', () => {
    expect(findBySlug(LIST, '')).toBe(null);
    expect(findBySlug(null, 'meera-nair')).toBe(null);
  });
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
    expect(Object.keys(THERAPIST_SEO)).toHaveLength(36);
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
