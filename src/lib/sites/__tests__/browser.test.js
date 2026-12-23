/** @jest-environment jsdom */
// Story 8.1 in the browser: the page's own address decides the API (criterion 5). jsdom's page
// is http://localhost, so the list here names it as one address or the other.
import { apiBase, apiHintScript, apiOrigin, publicApiBase } from '@/lib/api/config';
import { apiUrl } from '@/lib/api/request';

const ENV = { ...process.env };
const entry = (role, site, api) => ({ role, site, api });
const listWith = (here, there) => JSON.stringify([entry('main', here, 'http://api.main.localhost:1'), entry('portal', there, 'http://api.portal.localhost:1')]);
const links = () => [...document.head.querySelectorAll('link')].map((l) => [l.rel, l.getAttribute('href'), l.crossOrigin]);
const run = () => { new Function(apiHintScript())(); };

beforeEach(() => { document.head.innerHTML = ''; process.env = { ...ENV, NEXT_PUBLIC_API_URL: 'http://api.main.localhost:1/api', API_INTERNAL_URL: 'http://internal/api' }; });
afterEach(() => { process.env = { ...ENV }; });

test.each([
  ['main', listWith('http://localhost:3000', 'http://other.localhost'), 'http://api.main.localhost:1'],
  ['portal', listWith('http://other.localhost', 'http://localhost:3000'), 'http://api.portal.localhost:1'],
])('on the %s address: its own API for every call, and for the early connection', (_, list, api) => {
  process.env.KOOTT_BUILT_SITES = list;
  expect([publicApiBase(), apiBase(), apiOrigin(), apiUrl('/x')]).toEqual([`${api}/api`, `${api}/api`, api, `${api}/api/x`]);
  run();
  expect(links()).toEqual([['dns-prefetch', api, null], ['preconnect', api, 'anonymous']]);
});

test('with no list: NEXT_PUBLIC_API_URL', () => {
  process.env.KOOTT_BUILT_SITES = '';
  expect(publicApiBase()).toBe('http://api.main.localhost:1/api');
  run();
  expect(links()).toEqual([]);
});
