/**
 * Story 4.2, requirements 2 and 4: no code links or pushes to the old profile and
 * checkout pages (/therapist-profile, /online-child-psychologist/<slug>, and the
 * misspelt /online-child-psycologist/<slug>). Every Book button reaches /book/<slug>
 * through BookingGate (or the profile's openBooking); a profile link goes to
 * /service-page/<slug>.
 *
 * The files below may still name those paths, each for the reason given. Anything
 * else under src/ that does fails here.
 */
import fs from 'node:fs';
import path from 'node:path';

const SRC = path.join(process.cwd(), 'src');

/** A path string or template literal that starts with one of the old pages. */
const OLD_LINK = /[`'"]\/(therapist-profile\b|online-child-psyc?h?ologist\/)/;

const ALLOWED = {
  // The redirect itself, and the helper behind it.
  'app/therapist-profile/route.js': 'the D2 redirect',
  'lib/legacyTherapistRedirect.js': 'the redirect helper',
  // The one fallback for a card with no slug at all (requirement 2): one 308 to the profile.
  'lib/therapistCards.js': 'legacyProfileHref, for a card with no slug',
  'lib/clientJourney.js': 'therapistProfileHref, for a record with no slug',
  // Held: D3 keeps its page until H25 is answered (the runner's hold).
  'app/online-child-psychologist/[slug]/page.js': 'D3, held (H25)',
  'app/online-child-psychologist/[slug]/layout.tsx': 'D3, held (H25): its canonical and Open Graph URL',
  // Owned by other epics, riding the redirects (requirement 2's last line).
  'app/better-parenting/[slug]/page.js': 'E7',
  'components/TherapistCarousel.jsx': 'E7',
  'app/ads/page.js': 'D7',
  // Not links: path lists and analytics labels.
  'components/ConditionalPadding.jsx': 'a full-width path list',
  'components/analytics/ThirdPartyAnalytics.jsx': 'a page title for analytics',
  'analytics/redact.js': 'the path analytics records for an old link',
  'components/admin/marketing/__fixtures__/sampleReports.js': 'sample analytics data',
};

function sourceFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : sourceFiles(p);
    return /\.(jsx?|tsx?|mjs)$/.test(e.name) ? [p] : [];
  });
}

test('no file under src/ links or pushes to the old profile or checkout pages', () => {
  const offenders = sourceFiles(SRC)
    .map((p) => path.relative(SRC, p).split(path.sep).join('/'))
    .filter((rel) => !ALLOWED[rel])
    .flatMap((rel) => fs.readFileSync(path.join(SRC, rel), 'utf8').split('\n')
      .map((line, i) => (OLD_LINK.test(line) ? `${rel}:${i + 1}: ${line.trim()}` : null))
      .filter(Boolean));
  expect(offenders).toEqual([]);
});

test('every allowed file still exists (the list only shrinks)', () => {
  const missing = Object.keys(ALLOWED).filter((rel) => !fs.existsSync(path.join(SRC, rel)));
  expect(missing).toEqual([]);
});

test('the scan catches a link, a push and the misspelt path', () => {
  expect(OLD_LINK.test("router.push(`/online-child-psychologist/${slug}`)")).toBe(true);
  expect(OLD_LINK.test("href={'/therapist-profile?doctor=1'}")).toBe(true);
  expect(OLD_LINK.test("'/online-child-psycologist/x'")).toBe(true);
  expect(OLD_LINK.test("'/online-child-psychologist'")).toBe(false); // the listing's own 308 (4.1)
  expect(OLD_LINK.test("'/service-page/meera'")).toBe(false);
});
