/** @jest-environment node */
// Story 11.2 (requirement 8; SF-10): the newsletter sign-up goes through koott-b's
// POST /api/newsletter/subscribe { email, consent: true }. publicApi.newsletter.subscribe
// sends that and reads koott-b's answers (contract in the story's koott-b Status).
import { publicApi } from '@/lib/api/public';
import { isApiError } from '@/lib/api/errors';

const API = process.env.NEXT_PUBLIC_API_URL;
const answer = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

let calls;
const reply = (res) => {
  calls = [];
  global.fetch = jest.fn(async (url, init) => { calls.push({ url: String(url), init }); return res(); });
};
afterEach(() => { delete global.fetch; });

describe('publicApi.newsletter.subscribe', () => {
  it('POSTs { email, consent } as JSON to koott-b and resolves the 200 body', async () => {
    reply(() => answer(200, { success: true, message: 'Subscribed', data: { subscribed: true } }));
    await expect(publicApi.newsletter.subscribe({ email: 'a@x.test', consent: true }))
      .resolves.toEqual({ success: true, message: 'Subscribed', data: { subscribed: true } });
    expect(calls[0].url).toBe(`${API}/newsletter/subscribe`);
    expect(calls[0].init.method).toBe('POST');
    expect(calls[0].init.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(calls[0].init.body)).toEqual({ email: 'a@x.test', consent: true });
  });

  it.each([
    [400, 'INVALID_EMAIL', 'Invalid email'],
    [400, 'CONSENT_REQUIRED', 'Consent required'],
    [429, 'RATE_LIMITED', 'Too many requests, please try again later.'],
  ])('%i %s: an ApiError with koott-b\'s code and words', async (status, code, message) => {
    reply(() => answer(status, { success: false, code, message }));
    const err = await publicApi.newsletter.subscribe({ email: 'bad', consent: true }).catch((e) => e);
    expect(isApiError(err)).toBe(true);
    expect(err).toMatchObject({ status, code, message });
  });
});
