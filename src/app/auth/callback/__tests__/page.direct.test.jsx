/** @jest-environment jsdom */
// Story 4.1 (criteria 6 to 8): the return page in a direct build. Google's answer goes once to
// koott-b; the state's readable part only finds the way back; Cancel is quiet.
import { StrictMode } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import AuthCallback from '@/app/auth/callback/page';
import { callbackRedirect } from '@/lib/returnUrl';
import { googleReturnScript } from '@/lib/googleReturn';

jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn() }));
const mockLogin = jest.fn();
jest.mock('../../../../contexts/AuthContext', () => ({ useAuth: () => ({ login: mockLogin }) }));
jest.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(window.location.search) }));
// The full-page path's target, seen without navigating jsdom.
jest.mock('../../../../lib/returnUrl', () => {
  const actual = jest.requireActual('../../../../lib/returnUrl');
  return { ...actual, callbackRedirect: jest.fn(actual.callbackRedirect) };
});

const CODE = 'made-up-code-0123456789';
const ATTEMPT = 'Zq3xV8mN2pL5tR7wY1cB4dF6';
const USER = { id: 'u-a1', email: 'ops@e2e.test', role: 'admin' };
const stateOf = (said) => `${Buffer.from(JSON.stringify(said)).toString('base64url')}.signature`;
const POPUP = stateOf({ mode: 'popup', attempt: ATTEMPT, returnUrl: 'http://localhost/faq?a=1' });
const PAGE = stateOf({ mode: 'page', attempt: null, returnUrl: 'http://localhost/faq?a=1' });

let posted;
let calls;
let answer;
function open(params) {
  window.history.replaceState({}, '', `/auth/callback?${new URLSearchParams(params)}`);
  window.eval(googleReturnScript());
  return render(<AuthCallback />);
}
const wentTo = () => callbackRedirect.mock.results.map((r) => r.value);

beforeEach(() => {
  jest.clearAllMocks();
  process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN = 'direct';
  localStorage.clear();
  sessionStorage.clear();
  posted = [];
  calls = [];
  answer = [200, { success: true, data: { user: USER } }];
  window.BroadcastChannel = class { postMessage(data) { posted.push(data); } close() {} };
  global.fetch = jest.fn(async (url, init) => {
    calls.push([String(url).replace(process.env.NEXT_PUBLIC_API_URL, ''), JSON.parse(init.body)]);
    if (!answer) throw new TypeError('Failed to fetch');
    return { ok: answer[0] < 400, status: answer[0], headers: { get: () => null }, json: async () => answer[1] };
  });
  window.close = jest.fn();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.useFakeTimers();
});
afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
  jest.restoreAllMocks();
  delete window.BroadcastChannel;
  delete global.fetch;
  delete process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN;
});

it('popup: one exchange, then who signed in on the channel, with no code and no state', async () => {
  open({ code: CODE, state: POPUP, scope: 'openid email' });
  await waitFor(() => expect(window.close).toHaveBeenCalled());
  expect(calls).toEqual([['/auth/google-login', { code: CODE, state: POPUP }]]);
  expect(posted).toEqual([{ type: 'koott:google-sign-in-result', attempt: ATTEMPT, success: true, payload: { user: USER, returnUrl: '/faq?a=1' } }]);
  expect(mockLogin).toHaveBeenCalledWith(USER, { remember: true });
  expect(window.location.href).toBe('http://localhost/auth/callback');
  expect(JSON.stringify([{ ...localStorage }, { ...sessionStorage }, console.error.mock.calls])).not.toMatch(/made-up-code|signature/);
});

it('full page: back to the page they left, query kept, nothing on the channel', async () => {
  open({ code: CODE, state: PAGE });
  await waitFor(() => expect(wentTo()).toEqual(['/faq?a=1']));
  expect(posted).toEqual([]);
  expect(window.close).not.toHaveBeenCalled();
});

it('asks koott-b once, in strict mode, on a second render and on a reload', async () => {
  window.history.replaceState({}, '', `/auth/callback?${new URLSearchParams({ code: CODE, state: PAGE })}`);
  window.eval(googleReturnScript());
  const page = <StrictMode><AuthCallback /></StrictMode>;
  const { rerender, unmount } = render(page);
  await waitFor(() => expect(wentTo()).toEqual(['/faq?a=1']));
  rerender(page);
  unmount();
  window.eval(googleReturnScript()); // the reload: the address has nothing left
  render(page);
  expect(await screen.findByText('No active session found. Please log in again.')).toBeInTheDocument();
  expect(calls).toHaveLength(1);
});

it.each([null, 'https://evil.example/x', '//evil.example', '/\\evil.example', 'javascript:alert(1)', '/auth/callback'])('a return page of %j leads Home', async (returnUrl) => {
  sessionStorage.setItem('auth_return_url', '/somewhere/older');
  open({ code: CODE, state: stateOf({ mode: 'page', returnUrl }) });
  await waitFor(() => expect(wentTo()).toEqual(['/']));
});

it('Cancel in the popup: it closes, and says nothing to anybody', async () => {
  open({ error: 'access_denied', state: POPUP });
  await waitFor(() => expect(window.close).toHaveBeenCalled());
  expect([posted, calls, { ...localStorage }]).toEqual([[], [], {}]);
  expect(screen.queryByRole('alert')).toBeNull();
  // A browser that would not close it: on to the page they left.
  act(() => { jest.advanceTimersByTime(1000); });
  expect(wentTo()).toEqual(['/faq?a=1']);
});

it('Cancel on the full page: back where they were, with no words', async () => {
  open({ error: 'access_denied', state: PAGE });
  await waitFor(() => expect(wentTo()).toEqual(['/faq?a=1']));
  expect([posted, calls, { ...localStorage }]).toEqual([[], [], {}]);
  expect(screen.queryByText(/failed/i)).toBeNull();
});

it.each([
  ['refused by koott-b', { code: CODE }, [401, { success: false, message: 'Google sign-in could not be verified. Please try again.' }], 'Google sign-in could not be verified. Please try again.'],
  ['no connection', { code: CODE }, null, 'Google sign-in failed. Please try again.'],
  ['another error of Google\'s', { error: 'server_error' }, null, 'Google sign-in failed. Please try again.'],
])('%s: today\'s words, in the popup and on the full page', async (_, params, given, words) => {
  answer = given;
  const popup = open({ ...params, state: POPUP });
  await waitFor(() => expect(posted).toHaveLength(1));
  expect(posted[0]).toEqual({ type: 'koott:google-sign-in-result', attempt: ATTEMPT, success: false, payload: { error: words } });
  expect(calls).toHaveLength(params.code ? 1 : 0); // nothing to trade, nothing asked
  popup.unmount();
  open({ ...params, state: PAGE });
  expect(await screen.findByText('Authentication failed. Please try again.')).toBeInTheDocument();
  expect(mockLogin).not.toHaveBeenCalled();
  expect(localStorage.getItem('userData')).toBeNull();
});

it.each([
  ['nothing', {}], ['a code with no state', { code: CODE }], ['a state alone', { state: POPUP }], ['the old address', { mode: 'popup', attempt: ATTEMPT, returnUrl: '/faq' }],
])('opened by hand with %s: nothing is asked, sent or changed', async (_, params) => {
  localStorage.setItem('userData', '{"id":"somebody"}');
  open(params);
  expect(await screen.findByText('No active session found. Please log in again.')).toBeInTheDocument();
  expect([calls, posted]).toEqual([[], []]);
  expect(localStorage.getItem('userData')).toBe('{"id":"somebody"}');
  expect(mockLogin).not.toHaveBeenCalled();
});
