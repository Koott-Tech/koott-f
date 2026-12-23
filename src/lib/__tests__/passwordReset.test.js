/** @jest-environment jsdom */
// Story 5.10: what koott-b answers to a password reset, in words the form can show.
import { RESET_WORDS, readRefusal, resetByLink } from '../passwordReset';

const TOKEN = 'made-up-token-0123456789abcdef';
const PASSWORD = 'Made-up-Pa55!';
const WEAK = 'Password does not meet requirements';
const answer = (status, body) => ({
  ok: status < 300, status,
  json: async () => { if (body === undefined) throw new SyntaxError('no json'); return body; },
});
const logs = [];
beforeEach(() => {
  logs.length = 0;
  for (const how of ['log', 'info', 'warn', 'error', 'debug']) jest.spyOn(console, how).mockImplementation((...a) => logs.push(a));
});
afterEach(() => {
  expect(logs).toEqual([]); // a refusal, an answer and no answer are all silent
  jest.restoreAllMocks();
  jest.useRealTimers();
  delete global.fetch;
});
const reset = async (status, body) => {
  global.fetch = jest.fn(async () => answer(status, body));
  return resetByLink(TOKEN, PASSWORD);
};

it('sends one POST with the token and the password in its body, and nowhere else', async () => {
  expect(await reset(200, { success: true, message: 'ok' })).toEqual({ outcome: 'done' });
  expect(global.fetch).toHaveBeenCalledTimes(1);
  const [url, init] = global.fetch.mock.calls[0];
  expect(url).toBe(`${process.env.NEXT_PUBLIC_API_URL}/auth/reset-password`);
  expect(init).toMatchObject({ method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' } });
  expect(JSON.parse(init.body)).toEqual({ token: TOKEN, newPassword: PASSWORD });
});

it('a link that is used or too old, as `error` or as `code`', async () => {
  const message = 'This link has expired.';
  expect(await reset(400, { success: false, message, error: 'RESET_LINK_INVALID' })).toEqual({ outcome: 'bad-link', message });
  expect(await reset(400, { success: false, message, code: 'RESET_LINK_INVALID' })).toEqual({ outcome: 'bad-link', message });
  // As koott-b sends it: every refusal also carries a general code and the status.
  expect(await reset(400, { success: false, message, error: 'RESET_LINK_INVALID', statusCode: 400, code: 'BAD_REQUEST' })).toEqual({ outcome: 'bad-link', message });
  expect(await reset(400, { error: 'RESET_LINK_INVALID' })).toEqual({ outcome: 'bad-link', message: RESET_WORDS.badLink });
});

it('a refused password: the message and every reason', async () => {
  expect(await reset(400, { success: false, message: WEAK, error: ['Too short', 'Too common'] }))
    .toEqual({ outcome: 'refused', message: WEAK, reasons: ['Too short', 'Too common'] });
});

it('a limit has a message and no `success`; without a message, ours', async () => {
  expect(await reset(429, { message: 'Too many attempts.' })).toEqual({ outcome: 'refused', message: 'Too many attempts.', reasons: [] });
  expect(await reset(429)).toEqual({ outcome: 'refused', message: RESET_WORDS.tooMany, reasons: [] });
});

it('a save that failed is a refusal; a 200 that says it failed is too', async () => {
  expect(await reset(500, { success: false, message: 'Not saved.' })).toEqual({ outcome: 'refused', message: 'Not saved.', reasons: [] });
  expect(await reset(200, { success: false })).toEqual({ outcome: 'refused', message: RESET_WORDS.failed, reasons: [] });
});

describe.each([502, 503, 504])('%i', (status) => {
  it.each([
    ['nothing to read', undefined],
    ['a message', { success: false, message: 'Bad gateway' }],
    ['a message and a code, without koott-b’s `success`', { message: 'Bad gateway', code: 'UPSTREAM' }],
    ['a code', { success: false, code: 'UPSTREAM', message: '' }],
  ])('from a server in between, with %s: the password may be stored', async (_, body) => {
    expect(await reset(status, body)).toEqual({ outcome: 'unsure', message: RESET_WORDS.unsure });
  });

  it('koott-b’s own: an answer, in its words', async () => {
    const message = 'Many people are signing in right now. Please try again in a few seconds.';
    expect(await reset(status, { success: false, message, code: 'PASSWORDS_BUSY' })).toEqual({ outcome: 'refused', message, reasons: [] });
  });
});

it('no answer, or one that is not koott-b’s: the password may be stored', async () => {
  const unsure = { outcome: 'unsure', message: RESET_WORDS.unsure };
  expect(await reset(200)).toEqual(unsure);
  expect(await reset(500)).toEqual(unsure);
  global.fetch = jest.fn(async () => { throw new TypeError(`Failed to fetch ${TOKEN}`); });
  expect(await resetByLink(TOKEN, PASSWORD)).toEqual(unsure);
});

it('a time-out: the password may be stored', async () => {
  jest.useFakeTimers();
  global.fetch = jest.fn((_, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
  }));
  const out = resetByLink(TOKEN, PASSWORD);
  await jest.advanceTimersByTimeAsync(30_000);
  expect((await out).outcome).toBe('unsure');
});

it('never shows a text with the token or the password in it, in any case', async () => {
  for (const secret of [TOKEN, TOKEN.toUpperCase(), PASSWORD]) {
    expect(await reset(400, { message: `No: ${secret}`, error: [`Not ${secret}`, 'Too short'] }))
      .toEqual({ outcome: 'refused', message: RESET_WORDS.failed, reasons: ['Too short'] });
    expect((await reset(400, { message: `Old link ${secret}`, error: 'RESET_LINK_INVALID' })).message).toBe(RESET_WORDS.badLink);
  }
});

it('readRefusal: a code is not for reading; a sentence in `error` is; a list that became a message is not', () => {
  expect(readRefusal({ message: 'OTP_EXPIRED', error: 'OTP_EXPIRED' })).toEqual({ code: 'OTP_EXPIRED', message: '', reasons: [] });
  expect(readRefusal({ error: 'That code is wrong.' })).toEqual({ code: '', message: 'That code is wrong.', reasons: [] });
  expect(readRefusal({ message: 'Too short,Too common', error: ['Too short', 'Too common'] }))
    .toEqual({ code: '', message: '', reasons: ['Too short', 'Too common'] });
  expect(readRefusal(null)).toEqual({ code: '', message: '', reasons: [] });
});
