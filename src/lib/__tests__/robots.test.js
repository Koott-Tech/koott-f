// robots.txt (story 8.2): koott.in's rules for the bots it blocks or slows down, once
// indexing is on; and nothing but "keep out" while it is off.
import robots from '@/app/robots';

const env = { ...process.env };
afterEach(() => { process.env = { ...env }; });

/** robots.js reads the switch when it is loaded, as a build does. */
function withIndexing(value) {
  let rules;
  jest.isolateModules(() => {
    process.env.NEXT_PUBLIC_ALLOW_INDEXING = value;
    rules = require('../../app/robots').default();
  });
  return rules;
}

test('indexing off: every bot is kept out, and no sitemap is named', () => {
  delete process.env.NEXT_PUBLIC_ALLOW_INDEXING;
  expect(robots()).toEqual({ rules: [{ userAgent: '*', disallow: '/' }] });
});

test('indexing on: PetalBot stays out; dotbot and AhrefsBot wait 10 seconds and keep off the private pages', () => {
  const { rules, sitemap } = withIndexing('true');
  const [everyone, petal, slow] = rules;
  expect(sitemap).toBe('https://www.koott.in/sitemap.xml');
  expect(everyone).toMatchObject({ userAgent: '*', allow: '/', disallow: expect.arrayContaining(['/admin', '/profile', '/payment']) });
  expect(petal).toEqual({ userAgent: 'PetalBot', disallow: '/' });
  expect(slow).toEqual({ userAgent: ['dotbot', 'AhrefsBot'], allow: '/', disallow: everyone.disallow, crawlDelay: 10 });
  expect(rules).toHaveLength(3);
});
