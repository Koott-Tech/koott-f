/** @jest-environment jsdom */
import { captureException, setUser } from '../index';

const ORIGINAL = process.env.NEXT_PUBLIC_ERROR_TRACKING;

beforeEach(() => {
  global.fetch = jest.fn(() => Promise.resolve({ ok: true, status: 204 }));
  window.history.pushState({}, '', '/book/asha-k?coupon=SAVE10#slot');
  setUser(null);
});
afterEach(() => {
  delete global.fetch;
  if (ORIGINAL === undefined) delete process.env.NEXT_PUBLIC_ERROR_TRACKING;
  else process.env.NEXT_PUBLIC_ERROR_TRACKING = ORIGINAL;
});

test('with tracking on, one POST to the same-origin route with the expected body', () => {
  process.env.NEXT_PUBLIC_ERROR_TRACKING = 'on';
  setUser('u-42', 'client');
  const err = new RangeError('bad slot');
  err.stack = `RangeError: bad slot\n${'    at x (y.js:1:1)\n'.repeat(400)}`;
  err.digest = '4455';
  expect(captureException(err)).toBe(true);

  expect(global.fetch).toHaveBeenCalledTimes(1);
  const [url, init] = global.fetch.mock.calls[0];
  expect(url).toBe('/api/client-errors');
  expect(init.method).toBe('POST');
  expect(init.headers).toEqual({ 'Content-Type': 'application/json' });
  const body = JSON.parse(init.body);
  expect(Object.keys(body).sort()).toEqual(['digest', 'message', 'name', 'path', 'stack', 'user']);
  expect(body).toMatchObject({
    name: 'RangeError',
    message: 'bad slot',
    digest: '4455',
    path: '/book/asha-k',
    user: { id: 'u-42', role: 'client' },
  });
  expect(body.stack.length).toBe(4096);
});

test.each([[undefined], ['off']])('with NEXT_PUBLIC_ERROR_TRACKING=%s the browser sends nothing', (value) => {
  if (value === undefined) delete process.env.NEXT_PUBLIC_ERROR_TRACKING;
  else process.env.NEXT_PUBLIC_ERROR_TRACKING = value;
  expect(captureException(new Error('x'))).toBe(false);
  expect(global.fetch).not.toHaveBeenCalled();
});

test('a failed send never throws', () => {
  process.env.NEXT_PUBLIC_ERROR_TRACKING = 'on';
  global.fetch = jest.fn(() => Promise.reject(new Error('offline')));
  expect(() => captureException('plain string')).not.toThrow();
  expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toMatchObject({ name: 'Error', message: 'plain string' });
});
