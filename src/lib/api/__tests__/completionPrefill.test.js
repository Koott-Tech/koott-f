/** @jest-environment jsdom */
// Story 5.2: GET …/completion-prefill. The form works without it, so no failure may cost
// the therapist more than the pre-fill, and the answers stay out of the address, the
// browser's cache, its storage and the console.
import { psychologistApi } from '@/lib/api/staff';

const reply = (status, body) => ({ ok: status < 300, status, statusText: '', headers: { get: () => null }, json: async () => body, text: async () => JSON.stringify(body) });
const DATA = { client: { location: 'Kochi' }, previous: null };
const logs = ['log', 'info', 'warn', 'error'];

beforeEach(() => { localStorage.clear(); localStorage.setItem('userData', '{"id":"p1"}'); logs.forEach((l) => jest.spyOn(console, l).mockImplementation(() => {})); });
afterEach(() => { delete global.fetch; jest.restoreAllMocks(); });

test('asks by the session only, uncached, and resolves the data', async () => {
  global.fetch = jest.fn(async () => reply(200, { success: true, data: DATA }));
  await expect(psychologistApi.getCompletionPrefill('s/1')).resolves.toEqual(DATA);
  const [url, init] = global.fetch.mock.calls[0];
  expect(url).toMatch(/\/psychologists\/sessions\/s%2F1\/completion-prefill$/);
  expect(init.cache).toBe('no-store');
  expect(init.signal).toBeInstanceOf(AbortSignal); // given up after a while
  expect(JSON.stringify([localStorage, sessionStorage])).not.toContain('Kochi');
});

test.each([401, 403, 404, 500])('a %s rejects after one try, without signing out or logging', async (status) => {
  global.fetch = jest.fn(async () => reply(status, { success: false, message: 'No' }));
  await expect(psychologistApi.getCompletionPrefill('s1')).rejects.toMatchObject({ status });
  expect(global.fetch).toHaveBeenCalledTimes(1);
  expect(localStorage.getItem('userData')).toBe('{"id":"p1"}');
  expect(localStorage.getItem('auth_error')).toBeNull();
  logs.forEach((l) => expect(console[l]).not.toHaveBeenCalled());
});
