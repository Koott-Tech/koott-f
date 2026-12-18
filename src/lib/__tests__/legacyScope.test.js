/** @jest-environment jsdom */
import { LEGACY_CLASS, isLegacyPath, isReferencePath, legacyScopeScript } from '../legacyScope';
import { SERVICE_PAGE_SLUGS } from '@/data/servicePageSlugs';

// Story 1.1: the legacy style layer applies to every un-ported page and to no
// reference page. These are the 11 reference pages' routes (the login sheet is
// Home with ?login=1, which pathname never sees).
const REFERENCE = [
  '/',
  '/service-page/dr-anu',
  '/book/dr-anu',
  '/book/dr-anu/',
  '/profile',
  '/profile/sessions',
  '/profile/sessions/abc-123',
  '/profile/payments',
  '/profile/refunds',
  '/profile/refunds/r-9',
  '/lp/anxiety-therapy',
  '/conditions/anxiety',
  '/ad-malayalipsychologist', // story 3.10
];

// A sample of the Wix-port and old-Figma screens, plus near-misses.
const LEGACY = [
  '/about',
  '/blogs',
  '/blog/some-post/extra',
  '/book-malayali-psychologists/extra',
  '/pricing',
  '/contact',
  '/anxiety',
  '/profile/packages/extra',
  '/profile/sessions/abc/extra',
  '/payment-success',
  '/service-page',
  '/conditions',
  '/lp',
  '/ad-malayalipsychologist/more',
];

describe('legacyScope', () => {
  test.each(REFERENCE)('%s is a reference page and drops the legacy layer', (p) => {
    expect(isReferencePath(p)).toBe(true);
    expect(isLegacyPath(p)).toBe(false);
  });

  test.each(LEGACY)('%s keeps the legacy layer', (p) => {
    expect(isLegacyPath(p)).toBe(true);
  });

  test('an empty pathname keeps the legacy layer', () => {
    expect(isLegacyPath(undefined)).toBe(true);
  });

  test('the kit page drops the legacy layer but is not a reference page', () => {
    for (const p of ['/kit', '/kit/']) {
      expect(isLegacyPath(p)).toBe(false);
      expect(isReferencePath(p)).toBe(false);
    }
    expect(isLegacyPath('/kit/other')).toBe(true);
    expect(isLegacyPath('/kits')).toBe(true);
  });

  test('the therapist listing drops the legacy layer (story 4.1)', () => {
    for (const p of ['/book-malayali-psychologists', '/book-malayali-psychologists/']) {
      expect(isLegacyPath(p)).toBe(false);
      expect(isReferencePath(p)).toBe(false);
    }
  });

  test('the payment result and the sign-in return page drop the legacy layer (story 4.2)', () => {
    for (const p of ['/payment/success', '/payment/failure/', '/auth/callback']) {
      expect(isLegacyPath(p)).toBe(false);
      expect(isReferencePath(p)).toBe(false);
    }
    for (const p of ['/payment', '/payment/other', '/auth/callback/x']) expect(isLegacyPath(p)).toBe(true);
  });

  test('the four account sub-pages drop the legacy layer (story 5.1)', () => {
    for (const p of ['/profile/profile', '/profile/packages', '/profile/receipts/', '/profile/reports']) {
      expect(isLegacyPath(p)).toBe(false);
      expect(isReferencePath(p)).toBe(false);
    }
    for (const p of ['/profile/contact', '/profile/receipts/r-1', '/profile/reportsx']) expect(isLegacyPath(p)).toBe(true);
  });

  test('the 66 service pages drop the legacy layer (story 7.1); near-misses keep it', () => {
    expect(SERVICE_PAGE_SLUGS).toHaveLength(66);
    for (const slug of SERVICE_PAGE_SLUGS) {
      expect(isLegacyPath(`/${slug}`)).toBe(false);
      expect(isLegacyPath(`/${slug}/`)).toBe(false);
      expect(isReferencePath(`/${slug}`)).toBe(false);
    }
    for (const p of ['/anxiety-treatment/x', '/anxiety-treatmentx', '/xanxiety-treatment', '/business/extra', '/counselling/x']) {
      expect(isLegacyPath(p)).toBe(true);
    }
  });

  test('the Concerns hub and the CMS indexes and pages drop the legacy layer (story 7.2); near-misses keep it', () => {
    for (const p of ['/counselling', '/counselling/', '/assessments', '/assessments/adhd-test', '/better-parenting', '/better-parenting/calm-homes/']) {
      expect(isLegacyPath(p)).toBe(false);
    }
    for (const p of ['/counsellingx', '/assessments/a/b', '/better-parentingx', '/admin/assessments/create']) {
      expect(isLegacyPath(p)).toBe(true);
    }
  });

  test('the legal pages drop the legacy layer (story 6.1); near-misses keep it', () => {
    for (const p of ['/privacy-policy', '/terms-and-conditions/', '/refund-policy', '/therapy-agreement']) {
      expect(isLegacyPath(p)).toBe(false);
      expect(isReferencePath(p)).toBe(false);
    }
    for (const p of ['/privacy-policyx', '/refund-policy/x', '/refundpolicy', '/agreement']) expect(isLegacyPath(p)).toBe(true);
  });

  test('the blog drops the legacy layer (story 6.2); near-misses keep it', () => {
    for (const p of ['/blog', '/blog/', '/blog/anxiety-vs-stress', '/blog/categories/adhd', '/blog/categories/adhd/', '/members-area/abc-123/profile']) {
      expect(isLegacyPath(p)).toBe(false);
    }
    for (const p of ['/blogs', '/blog/a/b', '/blog/categories/a/b', '/members-area/abc', '/members-area/abc/profile/x']) {
      expect(isLegacyPath(p)).toBe(true);
    }
  });

  test('careers and events drop the legacy layer (story 6.3); near-misses keep it', () => {
    for (const p of ['/jobs', '/jobs/', '/jobs/consultant-psychologist', '/events', '/events/', '/events/marital-conflict-workshop']) {
      expect(isLegacyPath(p)).toBe(false);
    }
    for (const p of ['/job', '/jobs/a/b', '/eventsx', '/events/a/b', '/event-list', '/career']) {
      expect(isLegacyPath(p)).toBe(true);
    }
  });

  test('About, FAQ and Contact drop the legacy layer (story 6.1)', () => {
    for (const p of ['/about-us', '/about-us/', '/faq', '/faq/', '/get-in-touch', '/get-in-touch/']) expect(isLegacyPath(p)).toBe(false);
    for (const p of ['/about', '/about-us/x', '/faqs', '/faq/x', '/get-in-touchx', '/contact-us']) expect(isLegacyPath(p)).toBe(true);
  });

  test('the inline head script agrees with isLegacyPath', () => {
    const script = legacyScopeScript();
    const run = (path) => {
      document.documentElement.className = LEGACY_CLASS;
      window.history.replaceState(null, '', path);
      new Function(script)();
      return document.documentElement.classList.contains(LEGACY_CLASS);
    };
    for (const p of REFERENCE) expect(run(p)).toBe(false);
    for (const p of LEGACY) expect(run(p)).toBe(true);
    expect(run('/kit')).toBe(false);
    expect(run('/book-malayali-psychologists')).toBe(false);
    expect(run('/payment/success')).toBe(false);
    expect(run('/auth/callback')).toBe(false);
    expect(run('/profile/receipts')).toBe(false);
    expect(run('/anxiety-treatment')).toBe(false);
    expect(run('/best-psychologist-in-kochi/')).toBe(false);
    expect(run('/anxiety-treatmentx')).toBe(true);
  });
});
