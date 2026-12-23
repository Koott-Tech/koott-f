/** @jest-environment node */
// The old payment route passes a body on to koott-b's POST /payment/webhook, and anybody can call
// it: koott-b must be told who does, or it would count nobody (story 2.4).
import { POST } from '../route';

const ENV = { ...process.env };
const call = (headers = {}) => POST(new Request('http://localhost/api/payment/result', {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify({ event: 'payment.captured' }),
}));
const sent = () => global.fetch.mock.calls[0];

beforeEach(() => {
  process.env = { ...ENV, NEXT_PUBLIC_API_URL: 'http://backend.test/api', CONTACT_RELAY_SECRET: 'relay-s3cret' };
  global.fetch = jest.fn(async () => new Response('{}', { status: 200 }));
  jest.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => {
  process.env = { ...ENV };
  delete global.fetch;
  jest.restoreAllMocks();
});

test('the body goes on with the secret and the visitor\'s X-Forwarded-For, unchanged', async () => {
  expect((await call({ 'x-forwarded-for': '198.51.100.66, 203.0.113.9' })).status).toBe(200);
  expect(sent()[0]).toBe('http://backend.test/api/payment/webhook');
  expect(sent()[1].body).toBe('{"event":"payment.captured"}');
  expect(sent()[1].headers).toEqual({ 'Content-Type': 'application/json', 'x-koott-relay': 'relay-s3cret', 'X-Forwarded-For': '198.51.100.66, 203.0.113.9' });
});

test('a request without X-Forwarded-For sends none; without the secret nothing is added', async () => {
  await call();
  expect(sent()[1].headers).toEqual({ 'Content-Type': 'application/json', 'x-koott-relay': 'relay-s3cret' });
  delete process.env.CONTACT_RELAY_SECRET;
  global.fetch.mockClear();
  await call({ 'x-forwarded-for': '203.0.113.9' });
  expect(sent()[1]).toEqual({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"event":"payment.captured"}' });
});
