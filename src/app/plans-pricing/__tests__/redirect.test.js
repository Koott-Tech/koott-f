/**
 * Story 8.2, requirement 8: koott.in's indexed Wix plans URL,
 * /pricing-plans/plans-pricing, lands on Pricing in one 308, and so do its two plan
 * lists (/pricing-plans, /pricing-plans/list), where koott.in shows the same page; every
 * other /pricing-plans/* path still goes to the listing. Redirects are matched in
 * the order next.config.mjs lists them, so the exact rule must come first.
 */
import fs from 'node:fs';
import path from 'node:path';

const text = fs.readFileSync(path.join(process.cwd(), 'next.config.mjs'), 'utf8');
const RULES = [...text.matchAll(/\{\s*source:\s*'([^']+)',\s*destination:\s*'([^']+)',\s*permanent:\s*(true|false)\s*\}/g)]
  .map(([, source, destination, permanent]) => ({ source, destination, permanent: permanent === 'true' }));

/** The source pattern as a RegExp (only the forms these rules use: :name and :name*). */
const patternOf = (source) => new RegExp(`^${source
  .replace(/\/:[a-zA-Z]+\*/g, '(?:/.*)?')
  .replace(/:[a-zA-Z]+/g, '[^/]+')}$`);

/** The first rule that matches a path, as Next applies them. */
const firstRule = (p) => RULES.find((r) => patternOf(r.source).test(p));

test('/pricing-plans/plans-pricing answers one permanent redirect to /plans-pricing', () => {
  expect(firstRule('/pricing-plans/plans-pricing')).toEqual({ source: '/pricing-plans/plans-pricing', destination: '/plans-pricing', permanent: true });
  // /plans-pricing itself is the page: no rule moves it on (that would be a second hop).
  expect(firstRule('/plans-pricing')).toBeUndefined();
});

test.each(['/pricing-plans', '/pricing-plans/list'])('%s, koott.in\'s list of plans, answers one permanent redirect to /plans-pricing', (source) => {
  expect(firstRule(source)).toEqual({ source, destination: '/plans-pricing', permanent: true });
});

test('every other /pricing-plans/* path still goes to the listing', () => {
  for (const p of ['/pricing-plans/plans-pricing/extra', '/pricing-plans/payment']) {
    expect(firstRule(p)).toMatchObject({ destination: '/book-malayali-psychologists', permanent: true });
  }
});
