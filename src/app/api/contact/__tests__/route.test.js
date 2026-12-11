/** @jest-environment node */
/**
 * The contact relay to koott-b (story 13.3, requirement 8): with CONTACT_RELAY_SECRET set
 * it sends the secret and the X-Forwarded-For this request arrived with, unchanged, and
 * no x-client-ip; without the secret, neither.
 */
const ENV = { ...process.env };
let POST;

const form = { name: 'Asha', email: 'asha@example.com', phone: '9876543210', message: 'Hello' };
const call = (headers = {}) =>
  POST(new Request('http://localhost/api/contact', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(form),
  }));

beforeEach(() => {
  jest.resetModules();
  process.env = { ...ENV, NEXT_PUBLIC_BACKEND_URL: 'http://backend.test/api' };
  delete process.env.RESEND_API_KEY;
  global.fetch = jest.fn(() => Promise.resolve({ ok: true, status: 201 }));
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  ({ POST } = require('../route'));
});
afterEach(() => {
  process.env = { ...ENV };
  delete global.fetch;
  jest.restoreAllMocks();
});

const leadCall = () => global.fetch.mock.calls.find(([url]) => String(url).endsWith('/leads/inbound'));

test('with the secret: x-koott-relay and the incoming X-Forwarded-For, unchanged; no x-client-ip', async () => {
  process.env.CONTACT_RELAY_SECRET = 'relay-s3cret';
  const res = await call({ 'x-forwarded-for': '2001:db8::1, 10.0.0.2' });
  expect(res.status).toBe(200);
  const [url, init] = leadCall();
  expect(url).toBe('http://backend.test/api/leads/inbound');
  expect(init.headers).toEqual({
    'Content-Type': 'application/json',
    'x-koott-relay': 'relay-s3cret',
    'X-Forwarded-For': '2001:db8::1, 10.0.0.2',
  });
  expect(Object.keys(init.headers).map((h) => h.toLowerCase())).not.toContain('x-client-ip');
});

test('with the secret but no X-Forwarded-For: the secret only', async () => {
  process.env.CONTACT_RELAY_SECRET = 'relay-s3cret';
  await call();
  expect(leadCall()[1].headers).toEqual({ 'Content-Type': 'application/json', 'x-koott-relay': 'relay-s3cret' });
});

test('without the secret: no relay headers at all', async () => {
  delete process.env.CONTACT_RELAY_SECRET;
  await call({ 'x-forwarded-for': '203.0.113.9' });
  expect(leadCall()[1].headers).toEqual({ 'Content-Type': 'application/json' });
});

test('the no-mail-transport warning carries no name, email or phone', async () => {
  global.fetch = jest.fn(() => Promise.resolve({ ok: false, status: 500 }));
  const res = await call();
  expect(res.status).toBe(501);
  const logged = JSON.stringify(console.warn.mock.calls);
  for (const s of ['Asha', 'asha@example.com', '9876543210']) expect(logged).not.toContain(s);
});
