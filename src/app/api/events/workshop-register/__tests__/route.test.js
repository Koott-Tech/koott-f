/** @jest-environment node */
/**
 * The workshop registration relay to koott-b (story 12.2, requirement 4): like
 * /api/contact, with CONTACT_RELAY_SECRET set it sends `x-koott-relay` and the
 * X-Forwarded-For this request arrived with, unchanged, so koott-b's limits (5 per hour
 * per visitor, 3 per hour per email and per phone) count the visitor; without the
 * secret, neither. koott-b's answers pass through with their status and body.
 */
const ENV = { ...process.env };
let POST;

const form = { fullName: 'Asha Menon', email: 'asha@example.com', countryCode: '+91', phone: '9876543210', eventSlug: 'e2e-family-workshop' };
const PERSONAL = [form.fullName, form.email, form.phone];
const RATE_LIMITED = { success: false, message: 'Too many requests, please try again later.', code: 'RATE_LIMITED' };
const SAVED = { success: true, message: "Thank you — we've received your registration.", data: null };

const call = (headers = {}, body = JSON.stringify(form)) =>
  POST(new Request('http://localhost/api/events/workshop-register', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body,
  }));

const answer = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: new Headers(),
  json: () => (body === undefined ? Promise.reject(new SyntaxError('not JSON')) : Promise.resolve(body)),
});

/** koott-b's answer to POST /events/workshop-register (a function: it may throw). */
const backend = (reply) => { global.fetch = jest.fn(async () => reply()); };

beforeEach(() => {
  jest.resetModules();
  process.env = { ...ENV, NEXT_PUBLIC_API_URL: 'http://backend.test/api' };
  delete process.env.CONTACT_RELAY_SECRET;
  backend(() => answer(200, SAVED));
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  ({ POST } = require('../route'));
});
afterEach(() => {
  process.env = { ...ENV };
  delete global.fetch;
  jest.restoreAllMocks();
});

const relayed = () => global.fetch.mock.calls[0];
/** Every log line's arguments as text (an Error's message and stack too: JSON.stringify drops them). */
const logged = () => JSON.stringify([...console.warn.mock.calls, ...console.error.mock.calls]
  .map((args) => args.map((a) => (a instanceof Error ? `${a.name}: ${a.message} ${a.stack}` : a))));

describe('relay headers', () => {
  test('with the secret: x-koott-relay and the incoming X-Forwarded-For, unchanged; the form unchanged', async () => {
    process.env.CONTACT_RELAY_SECRET = 'relay-s3cret';
    const res = await call({ 'x-forwarded-for': '2001:db8::1, 10.0.0.2' });
    expect(res.status).toBe(200);
    const [url, init] = relayed();
    expect(url).toBe('http://backend.test/api/events/workshop-register');
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({
      'Content-Type': 'application/json',
      'x-koott-relay': 'relay-s3cret',
      'X-Forwarded-For': '2001:db8::1, 10.0.0.2',
    });
    expect(Object.keys(init.headers).map((h) => h.toLowerCase())).not.toContain('x-client-ip');
    expect(JSON.parse(init.body)).toEqual(form);
  });

  test('a forged first X-Forwarded-For hop goes on verbatim, the whole chain, so koott-b keys the trusted hop', async () => {
    process.env.CONTACT_RELAY_SECRET = 'relay-s3cret';
    await call({ 'x-forwarded-for': '198.51.100.66, 203.0.113.9' });
    expect(relayed()[1].headers['X-Forwarded-For']).toBe('198.51.100.66, 203.0.113.9');
  });

  test('with the secret but no X-Forwarded-For: the secret only', async () => {
    process.env.CONTACT_RELAY_SECRET = 'relay-s3cret';
    await call();
    expect(relayed()[1].headers).toEqual({ 'Content-Type': 'application/json', 'x-koott-relay': 'relay-s3cret' });
  });

  test('without the secret: no relay headers at all', async () => {
    await call({ 'x-forwarded-for': '203.0.113.9' });
    expect(relayed()[1].headers).toEqual({ 'Content-Type': 'application/json' });
  });
});

describe('koott-b’s answer passes through', () => {
  test('200: koott-b’s body', async () => {
    const res = await call();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(SAVED);
  });

  test('429: koott-b’s body and status (6th from one visitor, 4th to one email or phone)', async () => {
    backend(() => answer(429, RATE_LIMITED));
    const res = await call();
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual(RATE_LIMITED);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  test.each([
    [400, 'Please enter a valid email address.'],
    [404, 'Event not found.'],
    [409, 'This email is already registered for this event.'],
    [503, 'Could not load this event. Please try again later.'],
    [500, 'Could not save your registration. Please try again.'],
  ])('%i: koott-b’s body and status', async (status, message) => {
    const body = { success: false, message, error: message };
    backend(() => answer(status, body));
    const res = await call();
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual(body);
  });

  test('a refusal with no readable body: its status and today’s line', async () => {
    backend(() => answer(502));
    const res = await call();
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ success: false, error: 'Registration failed. Please try again.' });
  });
});

describe('failures log no personal data', () => {
  test('koott-b does not answer: 500, nothing personal or secret in the log', async () => {
    process.env.CONTACT_RELAY_SECRET = 'relay-s3cret';
    backend(() => { throw new Error(`connect failed for ${form.email} ${form.phone}`); });
    const res = await call();
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ success: false, error: 'Something went wrong. Please try again.' });
    expect(console.error).toHaveBeenCalled();
    for (const s of [...PERSONAL, 'relay-s3cret']) expect(logged()).not.toContain(s);
  });

  test('a body that is not JSON: 500, its text not in the log', async () => {
    const res = await call({}, `{"fullName":"${form.fullName}","email":"${form.email}"`);
    expect(res.status).toBe(500);
    expect(global.fetch).not.toHaveBeenCalled();
    for (const s of PERSONAL) expect(logged()).not.toContain(s);
  });
});
