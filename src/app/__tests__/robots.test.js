/** @jest-environment node */
// Story 8.2: robots.txt, as Next writes it from app/robots.js.
import { resolveRouteData } from 'next/dist/build/webpack/loaders/metadata/resolve-route-data';

const SIGNAL = 'Content-Signal: search=yes, ai-input=yes, ai-train=yes';
const file = async (allow) => {
  jest.resetModules();
  process.env.NEXT_PUBLIC_ALLOW_INDEXING = allow;
  return resolveRouteData((await import('../robots')).default(), 'robots');
};
const before = process.env.NEXT_PUBLIC_ALLOW_INDEXING;
afterAll(() => {
  if (before === undefined) delete process.env.NEXT_PUBLIC_ALLOW_INDEXING;
  else process.env.NEXT_PUBLIC_ALLOW_INDEXING = before;
});

test('open to search engines: koott.in’s line for AI systems stands in the block for everybody, once', async () => {
  const blocks = (await file('true')).split('\n\n');
  const everybody = blocks.find((b) => b.startsWith('User-Agent: *\n')).split('\n');
  expect(everybody).toContain('Allow: /');
  expect(everybody).toContain('Disallow: /admin');
  expect(everybody).toContain(SIGNAL);
  expect(blocks.filter((b) => b.includes('Content-Signal'))).toHaveLength(1);
  expect(blocks.at(-1).trim()).toBe('Sitemap: https://www.koott.in/sitemap.xml');
});

test('before launch: everything is closed, and nothing is offered to AI systems', async () => {
  expect((await file('false')).trim()).toBe('User-Agent: *\nDisallow: /');
});
