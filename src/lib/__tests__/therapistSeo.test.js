// Story 15.1, req 4: a therapist page's own metadata and structured data, and
// which record a koott.in /service-page/<slug> URL opens.
import { findBySlug } from '@/lib/therapistSlug';
import { therapistJsonLd, therapistMetadata, therapistSeo } from '@/lib/therapistSeo';
import { THERAPIST_SEO } from '@/data/therapistSeo';

const t = (first, last, extra = {}) => ({ first_name: first, last_name: last, ...extra });
const LIST = [
  t('Dr. Aswathi Usha', 'Raman'),
  t('Dr. Sangeetha O', 'S'),
  t('Irene', 'Cherian'),
  t('Renima K', 'Prema'),
  t('Meera', 'Nair'),
];

describe('findBySlug', () => {
  it('matches the name slug, then without a Wix "-1", then the first name', () => {
    expect(findBySlug(LIST, 'meera-nair')).toBe(LIST[4]);
    expect(findBySlug(LIST, 'renima-k-prema-1')).toBe(LIST[3]);
    expect(findBySlug(LIST, 'irene-mariam')).toBe(LIST[2]);
  });
  it('does not open the first doctor for another "dr-" slug', () => {
    expect(findBySlug(LIST, 'dr-sangeetha-o-s-1')).toBe(LIST[1]);
    expect(findBySlug(LIST, 'dr-unknown-person')).toBe(null);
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
