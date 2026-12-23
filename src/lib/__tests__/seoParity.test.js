// Story 7.1, step 0: how the service-page parity record reads a page
// (e2e/seo/parity.mjs), and the drift rules against live.
import { canonicalPath, extractParity, faqCount, ldPhones, liveDrift, parityDiffs, withOwnPictures } from '../../../e2e/seo/parity.mjs';

const HTML = `<!doctype html><html><head>
<title>Malayali Psychologist for Anxiety Treatment | Koott</title>
<meta name="description" content="Get help &amp; feel better">
<link rel="canonical" href="http://localhost:3500/anxiety-treatment">
<meta property="og:title" content="Anxiety | Koott"><meta property="og:url" content="http://localhost:3500/anxiety-treatment">
<meta property="og:image" content="https://static.wixstatic.com/media/a.webp">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"MedicalWebPage","name":"A"},{"@type":"FAQPage","mainEntity":[{"@type":"Question"},{"@type":"Question"}]}]}</script>
<script type="application/ld+json">{"@type":"MedicalBusiness","telephone":"+91 95390 07766"}</script>
</head><body><h1>Best online <b>counselling</b></h1></body></html>`;

describe('extractParity', () => {
  const got = extractParity(HTML);
  it('reads title, description, canonical path and the h1 text', () => {
    expect(got.title).toBe('Malayali Psychologist for Anxiety Treatment | Koott');
    expect(got.description).toBe('Get help & feel better');
    expect(got.canonical).toBe('/anxiety-treatment');
    expect(got.h1).toBe('Best online counselling');
    expect(got.h1Count).toBe(1);
  });
  it('reads og and twitter, a URL on this origin as its path, another origin kept whole', () => {
    expect(got.og).toEqual({ title: 'Anxiety | Koott', url: '/anxiety-treatment', image: 'https://static.wixstatic.com/media/a.webp' });
    expect(got.twitter).toEqual({ card: 'summary_large_image' });
  });
  it('reads the structured-data types, FAQ count and phone numbers', () => {
    expect(got.ldTypes).toEqual(['FAQPage', 'MedicalBusiness', 'MedicalWebPage']);
    expect(got.faqCount).toBe(2);
    expect(got.ldPhones).toEqual(['+91 95390 07766']);
  });
});

describe('helpers', () => {
  it('counts no FAQ and no phone on a page without them', () => {
    expect(faqCount([{ '@type': 'Organization' }])).toBe(0);
    expect(ldPhones([])).toEqual([]);
  });
  it('canonicalPath drops the origin and a trailing slash', () => {
    expect(canonicalPath('https://www.koott.in/a/')).toBe('/a');
    expect(canonicalPath(null)).toBeNull();
  });
});

describe('parityDiffs', () => {
  const got = extractParity(HTML);
  const want = { ...got };
  it('is empty when the page matches the fixture', () => {
    expect(parityDiffs(want, got)).toEqual([]);
  });
  it('wants our copy of a picture koott.in kept at Wix, where we have one (story 8.3)', () => {
    const list = { 'a.webp': { path: '/api/images/b/a.webp' } };
    const ours = { ...got, og: { ...got.og, image: '/api/images/b/a.webp' } };
    expect(parityDiffs(withOwnPictures(want, list), ours)).toEqual([]);
    expect(parityDiffs(withOwnPictures(want, list), got)[0]).toMatch(/^og: /);
    expect(withOwnPictures(want, {})).toEqual(want);
  });
  it('names each field that differs', () => {
    const d = parityDiffs({ ...want, h1: 'Other', faqCount: 3, ldPhones: ['x'] }, got);
    expect(d.map((l) => l.split(':')[0])).toEqual(['h1', 'faqCount', 'ldPhones']);
  });
  it('fails a page with two h1s even when the first matches', () => {
    expect(parityDiffs(want, { ...got, h1Count: 2 })).toEqual(['h1: 2 h1 elements; exactly one']);
  });
});

describe('liveDrift', () => {
  const got = extractParity(HTML);
  const live = {
    title: 'Malayali Psychologist for Anxiety Treatment | Koott',
    description: 'Get help & feel better',
    canonical: 'https://www.koott.in/anxiety-treatment',
    h1: ['Something else', 'Best online counselling'],
  };
  it('accepts any one of live\'s h1s', () => {
    expect(liveDrift(live, got)).toEqual([]);
  });
  it('reports a title, description or h1 that is not live\'s', () => {
    const d = liveDrift({ ...live, title: 'T', description: 'D', h1: ['H'] }, got);
    expect(d.map((l) => l.split(':')[0])).toEqual(['title', 'description', 'h1']);
  });
  it('has nothing to compare where live has no record', () => {
    expect(liveDrift(null, got)).toEqual([]);
  });
});
