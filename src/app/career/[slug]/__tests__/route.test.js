/** @jest-environment node */
/**
 * Story U1, item 9: /career/<slug with an en or em dash> answers ONE 308 to where the
 * role is (next.config.mjs leaves only those slugs to this route; oldAddresses.test.js
 * checks that side). koott-b is mocked through lib/careerSeo's loadJob.
 */
jest.mock('../../../../lib/careerSeo', () => {
  const actual = jest.requireActual('../../../../lib/careerSeo');
  return { ...actual, loadJob: jest.fn() };
});

const { loadJob } = require('../../../../lib/careerSeo');
const { GET, HEAD } = require('../route');

const DASHED = 'psychiatrist-—-part-time';
const ENCODED = 'psychiatrist-%E2%80%94-part-time';
const call = (raw, query = '') => GET(new Request(`http://localhost/career/${raw}${query}`), { params: Promise.resolve({ slug: raw }) });
/** loadJob answers a role only at these slugs. */
const rolesAt = (...slugs) => loadJob.mockImplementation(async (s) => (slugs.includes(s) ? { slug: s, title: 'Psychiatrist' } : null));

beforeEach(() => loadJob.mockReset());

test('a role stored under the plain slug: one 308 straight to it (no second hop through /jobs/<dashed>)', async () => {
  rolesAt('psychiatrist-part-time');
  const res = await call(ENCODED);
  expect(res.status).toBe(308);
  expect(res.headers.get('location')).toBe('/jobs/psychiatrist-part-time');
  expect(loadJob.mock.calls.map(([s]) => s)).toEqual([DASHED, 'psychiatrist-part-time']);
});

test('a koott.in role that keeps its dash: one 308 to the dashed /jobs address it answers at', async () => {
  rolesAt(DASHED);
  const res = await call(ENCODED);
  expect(res.status).toBe(308);
  expect(res.headers.get('location')).toBe(`/jobs/${ENCODED}`);
});

test('an en dash too, and the query rides along', async () => {
  rolesAt('child-behavioural-therapist-remote');
  const res = await call('child-behavioural-therapist-%E2%80%93-remote', '?utm_source=x');
  expect(res.headers.get('location')).toBe('/jobs/child-behavioural-therapist-remote?utm_source=x');
});

test('no role at either slug: /jobs/<slug as given>, whose page answers the 404 as before', async () => {
  rolesAt();
  const res = await call(ENCODED);
  expect(res.status).toBe(308);
  expect(res.headers.get('location')).toBe(`/jobs/${ENCODED}`);
});

test('koott-b cannot be asked: 503 with Retry-After, not cached, no Location', async () => {
  loadJob.mockRejectedValue(new Error('down'));
  const res = await call(ENCODED);
  expect(res.status).toBe(503);
  expect(res.headers.get('retry-after')).toBe('60');
  expect(res.headers.get('cache-control')).toBe('no-store');
  expect(res.headers.get('location')).toBeNull();
});

test('a build that serves two addresses (story 8.1): the role on the main one, from either', async () => {
  process.env.KOOTT_BUILT_SITES = JSON.stringify([{ role: 'main', site: 'https://www.koott.test', api: 'https://api.koott.test' }]);
  rolesAt('psychiatrist-part-time');
  const res = await call(ENCODED, '?x=1');
  delete process.env.KOOTT_BUILT_SITES;
  expect(res.headers.get('location')).toBe('https://www.koott.test/jobs/psychiatrist-part-time?x=1');
});

test('HEAD answers as GET', () => {
  expect(HEAD).toBe(GET);
});
