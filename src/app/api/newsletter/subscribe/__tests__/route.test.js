/** @jest-environment node */
/**
 * Story U1, item 2: POST /api/newsletter/subscribe keeps working. Production's blog
 * newsletter box (koott-frontend BlogNewsletterFooterCta) posts
 *   fetch('/api/newsletter/subscribe', { method: 'POST',
 *     headers: { 'Content-Type': 'application/json' },
 *     body: JSON.stringify({ email: trimmed, consent: true }) })
 * and reads `res.ok`. The route relays it to koott-b's POST /api/newsletter/subscribe
 * with the same body (and, with CONTACT_RELAY_SECRET, the relay headers), and answers
 * koott-b's status and body. Mock backend only: fetch is a jest.fn.
 */
const ENV = { ...process.env };
let POST;

const EMAIL = 'reader@example.com';
// The production request shape, byte for byte.
const PRODUCTION_BODY = JSON.stringify({ email: EMAIL, consent: true });
const SUBSCRIBED = { success: true, message: 'Subscribed', data: { subscribed: true } };
const RATE_LIMITED = { success: false, message: 'Too many requests, please try again later.', code: 'RATE_LIMITED' };

const call = (headers = {}, body = PRODUCTION_BODY) =>
  POST(new Request('http://localhost/api/newsletter/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body,
  }));

const answer = (status, body, headers = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: new Headers(headers),
  json: () => (body === undefined ? Promise.reject(new SyntaxError('not JSON')) : Promise.resolve(body)),
});

const backend = (reply) => { global.fetch = jest.fn(async () => reply()); };
const relayed = () => global.fetch.mock.calls[0];
const logged = () => JSON.stringify([...console.warn.mock.calls, ...console.error.mock.calls]
  .map((args) => args.map((a) => (a instanceof Error ? `${a.name}: ${a.message} ${a.stack}` : a))));

beforeEach(() => {
  jest.resetModules();
  process.env = { ...ENV, NEXT_PUBLIC_API_URL: 'http://backend.test/api' };
  delete process.env.CONTACT_RELAY_SECRET;
  backend(() => answer(200, SUBSCRIBED));
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  ({ POST } = require('../route'));
});
afterEach(() => {
  process.env = { ...ENV };
  delete global.fetch;
  jest.restoreAllMocks();
});

test('the production request: relayed once to koott-b, same body, koott-b’s 200 back (res.ok for the old box)', async () => {
  const res = await call();
  expect(global.fetch).toHaveBeenCalledTimes(1);
  const [url, init] = relayed();
  expect(url).toBe('http://backend.test/api/newsletter/subscribe');
  expect(init.method).toBe('POST');
  expect(init.body).toBe(PRODUCTION_BODY);
  expect(init.headers).toEqual({ 'Content-Type': 'application/json' });
  expect(init.cache).toBe('no-store');
  expect(res.status).toBe(200);
  expect(res.ok).toBe(true);
  expect(await res.json()).toEqual(SUBSCRIBED);
});

test('with CONTACT_RELAY_SECRET: x-koott-relay and the incoming X-Forwarded-For, so koott-b limits the visitor', async () => {
  process.env.CONTACT_RELAY_SECRET = 'relay-s3cret';
  await call({ 'x-forwarded-for': '203.0.113.9, 10.0.0.2' });
  expect(relayed()[1].headers).toEqual({
    'Content-Type': 'application/json',
    'x-koott-relay': 'relay-s3cret',
    'X-Forwarded-For': '203.0.113.9, 10.0.0.2',
  });
});

test.each([
  [400, { success: false, message: 'Invalid email', code: 'INVALID_EMAIL' }],
  [400, { success: false, message: 'Consent required', code: 'CONSENT_REQUIRED' }],
  [500, { success: false, message: 'Could not save subscription', code: 'INTERNAL_ERROR' }],
])('%i: koott-b’s status and body, unchanged', async (status, body) => {
  backend(() => answer(status, body));
  const res = await call();
  expect(res.status).toBe(status);
  expect(await res.json()).toEqual(body);
});

test('429: koott-b’s body, status and Retry-After', async () => {
  backend(() => answer(429, RATE_LIMITED, { 'Retry-After': '3600' }));
  const res = await call();
  expect(res.status).toBe(429);
  expect(res.headers.get('retry-after')).toBe('3600');
  expect(await res.json()).toEqual(RATE_LIMITED);
});

test('a body that is not JSON goes on as it is: koott-b decides (no parsing here)', async () => {
  backend(() => answer(400, { success: false, message: 'The request could not be processed.', code: 'BAD_REQUEST' }));
  const res = await call({}, '{"email":');
  expect(relayed()[1].body).toBe('{"email":');
  expect(res.status).toBe(400);
});

test('a body over 4 KB: 413, nothing relayed', async () => {
  const res = await call({}, JSON.stringify({ email: EMAIL, consent: true, pad: 'x'.repeat(5000) }));
  expect(res.status).toBe(413);
  expect(global.fetch).not.toHaveBeenCalled();
});

test('koott-b does not answer: 502, neither the address nor the secret in the log', async () => {
  process.env.CONTACT_RELAY_SECRET = 'relay-s3cret';
  backend(() => { throw new Error(`connect failed for ${EMAIL}`); });
  const res = await call();
  expect(res.status).toBe(502);
  expect(await res.json()).toEqual({ success: false, message: 'Could not save subscription', code: 'BAD_GATEWAY' });
  expect(console.error).toHaveBeenCalled();
  for (const s of [EMAIL, 'relay-s3cret']) expect(logged()).not.toContain(s);
});

test('the route holds no key: no Supabase, no service key, only the koott-b client', () => {
  const fs = require('node:fs');
  const src = fs.readFileSync(require.resolve('../route'), 'utf8');
  expect(src).not.toMatch(/supabase|SERVICE_ROLE|createClient/i);
  expect(src).toMatch(/publicApi\.relay\.newsletter/);
});
