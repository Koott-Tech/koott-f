/** @jest-environment jsdom */
// Story 4.1 (criteria 6 to 8): the Google button in a direct build. The popup opens in the
// press itself; koott-b's answer decides where it goes; what is late, closed or refused
// leaves the page as it was.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import GoogleSignIn from '@/components/features/login/GoogleSignIn';
import { startDirectGoogleSignIn } from '@/lib/api/googleDirect';

jest.mock('../../lib/api/googleDirect', () => ({ startDirectGoogleSignIn: jest.fn() }));
jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn() }));
const mockLogin = jest.fn();
jest.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ login: mockLogin, isRemembered: true }) }));
const mockRefresh = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mockRefresh }) }));

const GOOGLE = 'https://accounts.google.com/o/oauth2/v2/auth?state=a.b';
class FakeChannel {
  static open = new Set();
  constructor() { FakeChannel.open.add(this); }
  close() { FakeChannel.open.delete(this); }
}
let popup;
let answers;
const press = () => fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
const asked = (i = 0) => startDirectGoogleSignIn.mock.calls[i][0];
const settle = (i, how, value) => act(async () => { answers[i][how](value); });

beforeEach(() => {
  process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN = 'direct';
  answers = [];
  startDirectGoogleSignIn.mockReset().mockImplementation(() => new Promise((resolve, reject) => { answers.push({ resolve, reject }); }));
  FakeChannel.open.clear();
  window.BroadcastChannel = FakeChannel;
  window.history.replaceState({}, '', '/dev/google-sign-in?from=here');
  popup = { location: {}, focus: jest.fn(), close: jest.fn(), closed: false };
  jest.spyOn(window, 'open').mockReturnValue(popup);
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => { jest.restoreAllMocks(); delete window.BroadcastChannel; });
afterAll(() => { delete process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN; });

it('opens the popup in the press, asks koott-b, and then sends the popup to Google', async () => {
  render(<GoogleSignIn />);
  press();
  expect(window.open).toHaveBeenCalledTimes(1);
  expect(asked()).toEqual({ mode: 'popup', attempt: expect.stringMatching(/^[A-Za-z0-9_-]{32}$/), returnUrl: '/dev/google-sign-in?from=here', link: false });
  expect(popup.location.href).toBeUndefined();
  await settle(0, 'resolve', GOOGLE);
  expect(popup.location.href).toBe(GOOGLE);
  expect(FakeChannel.open.size).toBe(1);
});

it.each([
  ['a blocked popup', () => window.open.mockReturnValue(null)],
  ['a browser with no channel', () => { delete window.BroadcastChannel; }],
])('%s: the full page, with an attempt id all the same', (_, prepare) => {
  prepare();
  render(<GoogleSignIn link />);
  press();
  expect(asked()).toMatchObject({ mode: 'page', attempt: expect.any(String), link: true });
  expect(FakeChannel.open.size).toBe(0);
});

it('what follows a # stays here, and is no reason to load the page again', async () => {
  window.history.replaceState({}, '', '/dev/google-sign-in?from=here#secret');
  localStorage.setItem('userData', '{"id":"u-c1"}');
  localStorage.setItem('authRememberUntil', String(Date.now() + 86_400_000));
  render(<GoogleSignIn />);
  press();
  expect(asked().returnUrl).toBe('/dev/google-sign-in?from=here');
  const payload = { returnUrl: '/dev/google-sign-in?from=here' };
  await act(async () => { [...FakeChannel.open][0].onmessage({ data: { type: 'koott:google-sign-in-result', attempt: asked().attempt, success: true, payload } }); });
  expect(mockLogin).toHaveBeenCalledWith({ id: 'u-c1' }, { remember: true });
  expect(mockRefresh).toHaveBeenCalledTimes(1);
  expect(window.location.hash).toBe('#secret');
});

it('a return page outside Koott is Home; a very long query stays behind', () => {
  const { unmount } = render(<GoogleSignIn returnUrl="https://evil.example/x" />);
  press();
  expect(asked().returnUrl).toBe('/');
  unmount();
  window.history.replaceState({}, '', `/faq?q=${'a'.repeat(2000)}`);
  render(<GoogleSignIn />);
  press();
  expect(asked(1).returnUrl).toBe('/faq');
});

it.each(['Google sign-in is not available', 'Google sign-in failed. Please try again.'])('refused: the popup closes, "%s" is shown, and the button works again', async (words) => {
  const onError = jest.fn();
  render(<GoogleSignIn onError={onError} />);
  press();
  await settle(0, 'reject', new Error(words));
  expect(onError.mock.calls.map(([e]) => e.message)).toEqual([words]);
  expect(popup.close).toHaveBeenCalledTimes(1);
  expect(FakeChannel.open.size).toBe(0);
  press();
  await settle(1, 'resolve', GOOGLE);
  expect(popup.location.href).toBe(GOOGLE);
});

it.each(['resolve', 'reject'])('the popup closed before koott-b answered (%s): nothing is said', async (how) => {
  const onError = jest.fn();
  render(<GoogleSignIn onError={onError} />);
  press();
  popup.closed = true;
  await settle(0, how, how === 'resolve' ? GOOGLE : new Error('x'));
  expect(onError).not.toHaveBeenCalled();
  expect(popup.location.href).toBeUndefined();
  expect(FakeChannel.open.size).toBe(0);
});

it('pressed twice: only the second press counts, in whatever order the answers come', async () => {
  const onError = jest.fn();
  render(<GoogleSignIn onError={onError} />);
  press();
  press();
  expect(asked(1).attempt).not.toBe(asked(0).attempt);
  await settle(1, 'resolve', GOOGLE);
  await settle(0, 'resolve', `${GOOGLE}&first`);
  expect(popup.location.href).toBe(GOOGLE);
  expect(popup.close).not.toHaveBeenCalled();
  expect(onError).not.toHaveBeenCalled();
});

it('the button is gone before the answer: the empty popup closes', async () => {
  const { unmount } = render(<GoogleSignIn />);
  press();
  unmount();
  await settle(0, 'resolve', GOOGLE);
  await waitFor(() => expect(popup.close).toHaveBeenCalledTimes(1));
  expect(popup.location.href).toBeUndefined();
});
