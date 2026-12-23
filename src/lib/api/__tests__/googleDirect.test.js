/** @jest-environment jsdom */
// Story 4.1 (criteria 6 to 9): the direct Google sign-in's calls to koott-b, the one address it
// may open, and that a direct build leaves Supabase alone.
import { completeGoogleSignIn, isGoogleSignInConfigured, signOutOfSupabase, startGoogleSignIn } from '@/lib/api/auth';
import { completeDirectGoogleSignIn, googleAddress, startDirectGoogleSignIn } from '@/lib/api/googleDirect';
import { assertGoogleSignInSetting, isGoogleSignInDirect } from '@/lib/api/googleSetting';

jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn(() => ({ auth: { signOut: jest.fn(async () => ({})), getSession: jest.fn(async () => ({ data: {} })) } })) }));
const { createClient } = jest.requireMock('@supabase/supabase-js');

const FAILED = 'Google sign-in failed. Please try again.';
const GOOGLE = 'https://accounts.google.com/o/oauth2/v2/auth?client_id=made-up&state=a.b';
const ATTEMPT = 'Zq3xV8mN2pL5tR7wY1cB4dF6';
const USER = { id: 'u-c1', role: 'client', email: 'asha@e2e.test' };
const START = { mode: 'popup', attempt: ATTEMPT };

const answer = (status, body) => {
  global.fetch = jest.fn(async () => ({ ok: status < 400, status, headers: { get: () => null }, json: async () => body }));
};
const sent = () => [global.fetch.mock.calls[0][0].replace(process.env.NEXT_PUBLIC_API_URL, ''), JSON.parse(global.fetch.mock.calls[0][1].body)];

beforeAll(() => { AbortSignal.timeout ??= () => new AbortController().signal; });
beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN = 'direct';
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://supabase.test';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'made-up';
});
afterAll(() => {
  for (const name of ['GOOGLE_SIGN_IN', 'SUPABASE_URL', 'SUPABASE_ANON_KEY']) delete process.env[`NEXT_PUBLIC_${name}`];
  delete global.fetch;
});

describe('the setting', () => {
  it.each([[undefined, false], ['', false], ['supabase', false], ['direct', true]])('%j: direct is %s', (value, direct) => {
    if (value === undefined) delete process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN;
    else process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN = value;
    expect(assertGoogleSignInSetting).not.toThrow();
    expect(isGoogleSignInDirect()).toBe(direct);
  });

  it.each(['Direct', ' direct', 'on', 'true'])('%j stops the build', (value) => {
    process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN = value;
    expect(assertGoogleSignInSetting).toThrow('NEXT_PUBLIC_GOOGLE_SIGN_IN must be one of: supabase, direct');
  });
});

describe('starting', () => {
  it('asks koott-b with the plain return address, and answers Google\'s', async () => {
    answer(200, { success: true, data: { url: GOOGLE } });
    await expect(startDirectGoogleSignIn(START)).resolves.toBe(GOOGLE);
    expect(sent()).toEqual(['/auth/google/start', { redirectUri: `${window.location.origin}/auth/callback`, ...START }]);
    expect(global.fetch.mock.calls[0][1]).toMatchObject({ method: 'POST', credentials: 'include' });
  });

  it('says so when it is to link', async () => {
    answer(200, { success: true, data: { url: GOOGLE } });
    await startDirectGoogleSignIn({ ...START, link: true });
    expect(sent()[1].link).toBe(true);
  });

  it.each([
    [503, 'Google sign-in is not available'], // koott-b has the other setting
    [404, 'Google sign-in is not available'], // or is older than this
    [400, FAILED], [401, FAILED], [500, FAILED],
  ])('%s: "%s", not what the server said', async (status, words) => {
    answer(status, { success: false, message: 'inside words' });
    await expect(startDirectGoogleSignIn(START)).rejects.toThrow(words);
  });

  it('too many tries: koott-b\'s words, which say to wait', async () => {
    answer(429, { success: false, message: 'Too many tries. Please wait 15 minutes.' });
    await expect(startDirectGoogleSignIn(START)).rejects.toThrow('Too many tries. Please wait 15 minutes.');
    answer(429, null);
    await expect(startDirectGoogleSignIn(START)).rejects.toThrow(/\S/);
  });

  it('no answer: today\'s words', async () => {
    global.fetch = jest.fn(async () => { throw new TypeError('Failed to fetch'); });
    await expect(startDirectGoogleSignIn(START)).rejects.toThrow(FAILED);
  });

  it.each([
    undefined, '', '/o/oauth2/v2/auth', 'http://accounts.google.com/x', 'https://accounts.google.com:8443/x', 'https://accounts.google.com.evil.example/x',
    'https://accounts.google.com@evil.example/x', 'https://someone@accounts.google.com/x', 'https://evil.example/accounts.google.com', 'https://www.google.com/x',
    'https://accounts.google.co/x', 'http://localhost:5999/x', '//evil.example', 'javascript:alert(1)//accounts.google.com', 'data:text/html,x',
  ])('goes nowhere but to Google: %j is refused', async (url) => {
    expect(() => googleAddress(url)).toThrow(FAILED);
    answer(200, { success: true, data: { url } });
    await expect(startDirectGoogleSignIn(START)).rejects.toThrow(FAILED);
  });
});

describe('finishing', () => {
  it('sends the code and the state, and keeps only the user', async () => {
    answer(200, { success: true, data: { user: USER } });
    await expect(completeDirectGoogleSignIn({ code: 'made-up-code', state: 'made.up', error: '' })).resolves.toEqual({ status: 'signed-in', user: USER });
    expect(sent()).toEqual(['/auth/google-login', { code: 'made-up-code', state: 'made.up' }]);
    expect(JSON.parse(localStorage.getItem('userData'))).toEqual(USER);
    expect(JSON.stringify({ ...localStorage })).not.toMatch(/made-up-code|made\.up/);
  });

  it.each([[401, { success: false, message: 'Google sign-in could not be verified. Please try again.' }, 'Google sign-in could not be verified. Please try again.'], [500, {}, FAILED], [200, { success: true, data: {} }, FAILED]])('%s: signs nobody in or out', async (status, body, words) => {
    localStorage.setItem('userData', '{"id":"somebody"}');
    answer(status, body);
    await expect(completeDirectGoogleSignIn({ code: 'c', state: 's' })).rejects.toThrow(words);
    expect(localStorage.getItem('userData')).toBe('{"id":"somebody"}');
  });
});

it('a direct build never makes a Supabase client, even with Supabase\'s settings there', async () => {
  expect(isGoogleSignInConfigured()).toBe(true);
  await signOutOfSupabase();
  await expect(completeGoogleSignIn()).resolves.toEqual({ status: 'unconfigured' });
  await expect(startGoogleSignIn('http://localhost/auth/callback')).rejects.toThrow('Supabase configuration missing');
  expect(createClient).not.toHaveBeenCalled();
  process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN = 'supabase';
  await signOutOfSupabase();
  expect(createClient).toHaveBeenCalledTimes(1);
});
