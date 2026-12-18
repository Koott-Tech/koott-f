/** @jest-environment node */
/**
 * The contact relay to koott-b.
 * - Story 13.3, requirement 8: with CONTACT_RELAY_SECRET set it sends the secret and the
 *   X-Forwarded-For this request arrived with, unchanged, and no x-client-ip; without
 *   the secret, neither.
 * - Story 12.2, requirement 4: no limiter of its own (koott-b's counts the visitor);
 *   the email goes only after koott-b accepted the lead; koott-b's 429 is passed on and
 *   nothing is sent; no personal data in any log line.
 */
const ENV = { ...process.env };
let POST;

const form = { name: 'Asha', email: 'asha@example.com', phone: '9876543210', message: 'Hello from the test form' };
const PERSONAL = [form.name, form.email, form.phone, form.message];
const RATE_LIMITED = { success: false, message: 'Too many requests, please try again later.' };

const call = (headers = {}) =>
  POST(new Request('http://localhost/api/contact', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(form),
  }));

/** A fetch answer as lib/api's 'response' profile and this route read it. */
const answer = (status, body = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: new Headers(),
  json: () => Promise.resolve(body),
  text: () => Promise.resolve(JSON.stringify(body)),
});

/** fetch: koott-b's /leads/inbound answers `lead` (a function: its answer, or it throws); Resend answers `mail`. */
function backend({ lead = () => answer(201, { success: true, data: { saved: true } }), mail = () => answer(200, { id: 'e2e' }) } = {}) {
  global.fetch = jest.fn(async (url) => (String(url).startsWith('https://api.resend.com') ? mail() : lead()));
}

/** Load the route with the settings in force (FROM is read when the module loads). */
function load({ resend = false } = {}) {
  if (resend) {
    process.env.RESEND_API_KEY = 're_test_key';
    process.env.RESEND_FROM = 'website@e2e.test';
  }
  jest.resetModules();
  ({ POST } = require('../route'));
}

beforeEach(() => {
  jest.resetModules();
  process.env = { ...ENV, NEXT_PUBLIC_API_URL: 'http://backend.test/api' };
  delete process.env.RESEND_API_KEY;
  delete process.env.RESEND_FROM;
  delete process.env.RESEND_FROM_EMAIL;
  delete process.env.CONTACT_RELAY_SECRET;
  backend();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  load();
});
afterEach(() => {
  process.env = { ...ENV };
  delete global.fetch;
  jest.restoreAllMocks();
});

const leadCalls = () => global.fetch.mock.calls.filter(([url]) => String(url).endsWith('/leads/inbound'));
const leadCall = () => leadCalls()[0];
const resendCalls = () => global.fetch.mock.calls.filter(([url]) => String(url).startsWith('https://api.resend.com'));
/** Every log line's arguments as text (an Error's message and stack too: JSON.stringify drops them). */
const logged = () => JSON.stringify([...console.warn.mock.calls, ...console.error.mock.calls]
  .map((args) => args.map((a) => (a instanceof Error ? `${a.name}: ${a.message} ${a.stack}` : a))));

describe('relay headers (13.3)', () => {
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
    await call({ 'x-forwarded-for': '203.0.113.9' });
    expect(leadCall()[1].headers).toEqual({ 'Content-Type': 'application/json' });
  });

  test('a forged first X-Forwarded-For hop goes on verbatim, the whole chain, so koott-b keys the trusted hop', async () => {
    process.env.CONTACT_RELAY_SECRET = 'relay-s3cret';
    await call({ 'x-forwarded-for': '198.51.100.66, 203.0.113.9' });
    expect(leadCall()[1].headers['X-Forwarded-For']).toBe('198.51.100.66, 203.0.113.9');
  });
});

describe('no limiter of its own (12.2): koott-b counts', () => {
  test('ten messages from one address in a row all reach koott-b', async () => {
    for (let i = 0; i < 10; i += 1) {
      const res = await call({ 'x-forwarded-for': '203.0.113.9' });
      expect(res.status).toBe(200);
    }
    expect(leadCalls()).toHaveLength(10);
  });
});

describe('koott-b refuses: 429 passed on, nothing emailed (12.2)', () => {
  test('429: koott-b’s body and status; Resend never called', async () => {
    backend({ lead: () => answer(429, RATE_LIMITED) });
    load({ resend: true });
    const res = await call();
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual(RATE_LIMITED);
    expect(resendCalls()).toHaveLength(0);
  });

  test('429 with no readable body: koott-b’s limiter line', async () => {
    backend({ lead: () => ({ ...answer(429), json: () => Promise.reject(new SyntaxError('not JSON')) }) });
    load({ resend: true });
    const res = await call();
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ success: false, message: 'Too many requests, please try again later.', code: 'RATE_LIMITED' });
    expect(resendCalls()).toHaveLength(0);
  });

  test.each([400, 500, 503])('%i: 502 with today’s line; Resend never called', async (status) => {
    backend({ lead: () => answer(status, { success: false, message: 'Something went wrong' }) });
    load({ resend: true });
    const res = await call();
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ message: 'We couldn’t send that just now.' });
    expect(resendCalls()).toHaveLength(0);
  });

  test('no answer (timeout): 502; Resend never called', async () => {
    backend({ lead: () => { throw Object.assign(new Error('The operation was aborted'), { name: 'AbortError' }); } });
    load({ resend: true });
    const res = await call();
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ message: 'We couldn’t send that just now.' });
    expect(resendCalls()).toHaveLength(0);
  });

  test('no answer without Resend: 502, not the old "not configured" 501', async () => {
    backend({ lead: () => { throw new TypeError('fetch failed'); } });
    load();
    const res = await call();
    expect(res.status).toBe(502);
  });
});

describe('koott-b accepted (201): the email goes (12.2)', () => {
  test('with Resend: one email after the lead, 200 { ok: true }', async () => {
    load({ resend: true });
    const res = await call();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(resendCalls()).toHaveLength(1);
    const order = global.fetch.mock.calls.map(([url]) => (String(url).startsWith('https://api.resend.com') ? 'mail' : 'lead'));
    expect(order).toEqual(['lead', 'mail']);
    const mail = JSON.parse(resendCalls()[0][1].body);
    expect(mail).toMatchObject({ from: 'website@e2e.test', reply_to: form.email });
    expect(mail.text).toContain(form.message);
  });

  test('without Resend: the saved lead is the answer', async () => {
    const res = await call();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ message: 'Thanks — we have your message and will get back to you soon.' });
    expect(resendCalls()).toHaveLength(0);
  });

  test('Resend fails after the lead was saved: 502 as today (H-held)', async () => {
    backend({ mail: () => answer(422, { message: `invalid reply_to ${form.email}` }) });
    load({ resend: true });
    const res = await call();
    expect(res.status).toBe(502);
    expect(leadCalls()).toHaveLength(1);
  });
});

describe('logs carry no personal data', () => {
  test.each([
    ['koott-b refuses', { lead: () => answer(500, { message: `bad lead for ${form.email}` }) }],
    ['koott-b does not answer', { lead: () => { throw new Error(`connect failed for ${form.email}`); } }],
    ['Resend refuses', { mail: () => answer(422, { message: `invalid reply_to ${form.email} ${form.phone}` }) }],
    ['Resend does not answer', { mail: () => { throw new Error(`socket closed: ${form.name} ${form.email}`); } }],
  ])('%s', async (_, answers) => {
    backend(answers);
    load({ resend: true });
    await call({ 'x-forwarded-for': '203.0.113.9' });
    expect(console.warn.mock.calls.length + console.error.mock.calls.length).toBeGreaterThan(0);
    for (const s of PERSONAL) expect(logged()).not.toContain(s);
  });

  test('the relay secret is never logged', async () => {
    process.env.CONTACT_RELAY_SECRET = 'relay-s3cret';
    backend({ lead: () => answer(500) });
    load();
    await call();
    expect(logged()).not.toContain('relay-s3cret');
  });
});
