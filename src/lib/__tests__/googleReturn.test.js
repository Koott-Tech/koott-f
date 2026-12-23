/** @jest-environment jsdom */
// Story 4.1 (criteria 6, 8): Google's code and state leave the address in <head>, are handed
// over once, and the readable part of a state is only ever a way back.
import fs from 'node:fs';
import { forgetReturnPage, googleReturnScript, keepReturnPage, readState, takeGoogleReturn, takeReturnPage } from '../googleReturn';

const CODE = '4/made-up-code-0123456789';
const ATTEMPT = 'Zq3xV8mN2pL5tR7wY1cB4dF6';
const b64 = (value) => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url');
const STATE = `${b64({ mode: 'popup', attempt: ATTEMPT, returnUrl: null, n: 'x' })}.signature`;
const query = (params) => new URLSearchParams(params).toString();

/** The browser's Navigation API, as far as the script touches it. */
let first;
class Navigation {
  get activation() { return { entry: { key: 'k1', url: first }, from: null, navigationType: 'push' }; }
  get currentEntry() { return { key: 'k1', url: window.location.href }; }
}

function open(path, signIn = true) {
  history.replaceState({ kept: 1 }, '', path);
  first = window.location.href;
  window.navigation = new Navigation();
  window.eval(googleReturnScript(signIn));
}

it('empties the address, hands the answer over once and leaves nothing on the page', () => {
  open(`/auth/callback?${query({ code: CODE, state: STATE, scope: 'openid', authuser: '0' })}`);
  expect(window.location.href).toBe('http://localhost/auth/callback');
  expect(window.navigation.activation.entry.url).toBe('http://localhost/auth/callback');
  expect(history.state).toEqual({ kept: 1 });
  const ours = () => Object.getOwnPropertyNames(window).filter((k) => /koott/i.test(k));
  const take = window[ours()[0]];
  expect(JSON.stringify([String(take), document.documentElement.outerHTML, { ...localStorage }, { ...sessionStorage }, document.cookie])).not.toMatch(/made-up-code|signature/);
  expect(takeGoogleReturn()).toEqual({ code: CODE, state: STATE, error: '' });
  expect([takeGoogleReturn(), take(), ours()]).toEqual([null, null, []]);
});

it('takes a refusal, and whatever else came with it, out too', () => {
  open(`/auth/callback?${query({ error: 'access_denied', state: STATE })}#code=${CODE}`);
  expect(window.location.href).toBe('http://localhost/auth/callback');
  expect(takeGoogleReturn()).toEqual({ code: '', state: STATE, error: 'access_denied' });
});

it('does the same for a therapist\'s calendar, in every build', () => {
  for (const signIn of [true, false]) {
    open(`/auth/google-calendar/callback?${query({ code: CODE, state: 'koott-b.signed', scope: 'calendar' })}`, signIn);
    expect(window.location.href).toBe('http://localhost/auth/google-calendar/callback');
    expect(takeGoogleReturn()).toEqual({ code: CODE, state: 'koott-b.signed', error: '' });
  }
});

it('leaves the sign-in to Supabase, which reads the address itself, in a build that uses it', () => {
  open(`/auth/callback?${query({ code: CODE })}`, false);
  expect(window.location.search).toBe(`?${query({ code: CODE })}`);
  expect(takeGoogleReturn()).toBeNull();
});

it.each(['/auth/callback', '/auth/google-calendar/callback', '/faq?code=1&state=2', '/?code=1', '/auth/callback/more?code=1'])('leaves %s alone', (path) => {
  open(path);
  expect(window.location.pathname + window.location.search).toBe(path);
  expect(takeGoogleReturn()).toBeNull();
});

it('stands before anything but the other script like it', () => {
  const layout = fs.readFileSync('src/app/layout.js', 'utf8');
  const head = layout.slice(layout.indexOf('<head>'));
  expect([...head.matchAll(/__html: (\w+)\(/g)].slice(0, 3).map((m) => m[1])).toEqual(['resetLinkScript', 'googleReturnScript', 'loginEntryScript']);
  expect(head).toContain('<script dangerouslySetInnerHTML={{ __html: googleReturnScript(isGoogleSignInDirect()) }} />');
});

describe('readState', () => {
  it('reads mode and attempt, with and without the signs base64url changes, and no return page', () => {
    expect(readState(STATE)).toEqual({ mode: 'popup', attempt: ATTEMPT });
    const odd = b64({ mode: 'page', returnUrl: 'http://localhost/???>>>~~~' });
    expect(odd).toMatch(/[-_]/);
    expect(readState(`${odd}.x`)).toEqual({ mode: 'page', attempt: null });
  });

  const NOTHING = { mode: 'page', attempt: null };
  it.each([
    ['nothing', undefined], ['empty', ''], ['no signature', b64({ mode: 'popup' })], ['an empty signature', `${b64({ mode: 'popup' })}.`],
    ['three parts', `${STATE}.x`], ['not base64', '%%%.x'], ['not JSON', `${b64('hello')}.x`], ['null', `${b64('null')}.x`], ['not UTF-8', `${Buffer.from([255, 254]).toString('base64url')}.x`],
    ['other types', `${b64({ mode: { popup: 1 }, attempt: 5, returnUrl: ['/x'] })}.x`], ['a short attempt', `${b64({ attempt: 'short' })}.x`],
  ])('%s: the full page, no attempt', (_, state) => {
    expect(readState(state)).toEqual(NOTHING);
  });
});

describe('the page to come back to', () => {
  const OTHER = 'B'.repeat(24);
  const kept = () => JSON.stringify({ ...sessionStorage });

  it('is given to its own attempt, once', () => {
    keepReturnPage(ATTEMPT, '/faq?a=1');
    expect(takeReturnPage(ATTEMPT)).toBe('/faq?a=1');
    expect(kept()).toBe('{}');
    expect(takeReturnPage(ATTEMPT)).toBeNull();
  });

  it.each([['another attempt', OTHER], ['no attempt', null], ['a bad attempt', 'short']])('%s gets nothing, and it is gone', (_, attempt) => {
    keepReturnPage(attempt === OTHER ? ATTEMPT : attempt, '/faq');
    expect(takeReturnPage(attempt)).toBeNull();
    expect(kept()).toBe('{}');
  });

  it.each(['not json', 'null', '5', `{"attempt":"${ATTEMPT}","path":["/x"]}`])('%s in its place is no page', (value) => {
    keepReturnPage(ATTEMPT, '/faq');
    sessionStorage.setItem(Object.keys(sessionStorage)[0], value);
    expect(takeReturnPage(ATTEMPT)).toBeNull();
    expect(kept()).toBe('{}');
  });

  it('storage blocked: no page, no error', () => {
    const blocked = jest.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => { throw new Error('blocked'); });
    keepReturnPage(ATTEMPT, '/faq');
    forgetReturnPage();
    expect(takeReturnPage(ATTEMPT)).toBeNull();
    blocked.mockRestore();
  });
});
