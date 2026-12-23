/** @jest-environment jsdom */
// Story 10.1 (requirement 2): one check keeps every "send them back to" address
// on Koott — the Google callback's returnUrl, its auth_return_url sessionStorage
// value and referrer fallback, and staffDestination's ?next=.
import { callbackRedirect, safeReturnPath } from '@/lib/returnUrl';
import { staffDestination } from '@/lib/staffRoles';

const ORIGIN = 'http://localhost';
const BAD = ['//evil.example', '/\\evil.example', 'https://evil.example/x', '/\t/evil.example', '/acc\nount', '/acc\rount', 'javascript:alert(1)', 'data:text/html,hi',
  // This site's own address, whose path alone is another site's.
  '/.//evil.example/x', '/a/..//evil.example/x', '/%2e//evil.example/x', './/evil.example/x', `${ORIGIN}//evil.example/x`];

describe('safeReturnPath', () => {
  it.each(BAD)('refuses %j', (bad) => {
    expect(safeReturnPath(bad, ORIGIN)).toBeNull();
  });

  it('keeps a Koott path with its query and hash', () => {
    expect(safeReturnPath('/account?tab=sessions', ORIGIN)).toBe('/account?tab=sessions');
    expect(safeReturnPath('/blog/post#top', ORIGIN)).toBe('/blog/post#top');
  });

  it('turns a full Koott URL into its path', () => {
    expect(safeReturnPath(`${ORIGIN}/book/meera?x=1`, ORIGIN)).toBe('/book/meera?x=1');
  });

  it('refuses nothing at all', () => {
    expect(safeReturnPath('', ORIGIN)).toBeNull();
    expect(safeReturnPath(null, ORIGIN)).toBeNull();
    expect(safeReturnPath(undefined, ORIGIN)).toBeNull();
  });

  it('uses this site when no origin is given', () => {
    expect(safeReturnPath('/account')).toBe('/account');
    expect(safeReturnPath('https://evil.example/x')).toBeNull();
  });
});

describe('callbackRedirect (full-page Google sign-in)', () => {
  const at = (o) => callbackRedirect({ origin: ORIGIN, ...o });

  it.each(BAD)('goes to "/" for a returnUrl of %j', (bad) => {
    expect(at({ returnUrl: bad })).toBe('/');
  });

  it('keeps /account?tab=sessions', () => {
    expect(at({ returnUrl: '/account?tab=sessions' })).toBe('/account?tab=sessions');
  });

  it.each(BAD)('goes to "/" for a stored auth_return_url of %j', (bad) => {
    expect(at({ storedUrl: bad })).toBe('/');
  });

  it('uses a stored Koott path when there is no returnUrl', () => {
    expect(at({ storedUrl: '/account?tab=sessions' })).toBe('/account?tab=sessions');
  });

  it('uses a Koott referrer, never another site or the callback itself', () => {
    expect(at({ referrer: `${ORIGIN}/book/meera?x=1` })).toBe('/book/meera?x=1');
    expect(at({ referrer: 'https://evil.example/x' })).toBe('/');
    expect(at({ referrer: 'https://accounts.google.com/o/oauth2' })).toBe('/');
    expect(at({ referrer: `${ORIGIN}/auth/callback?mode=popup` })).toBe('/');
  });

  it('prefers returnUrl, then the stored value, then the referrer', () => {
    expect(at({ returnUrl: '/a', storedUrl: '/b', referrer: `${ORIGIN}/c` })).toBe('/a');
    expect(at({ storedUrl: '/b', referrer: `${ORIGIN}/c` })).toBe('/b');
  });

  it('never sends anyone back to the callback page', () => {
    expect(at({ returnUrl: '/auth/callback' })).toBe('/');
  });

  it('goes home with nothing to go on', () => {
    expect(at({})).toBe('/');
  });
});

describe('staffDestination uses the same check', () => {
  const withNext = (next) => window.history.replaceState({}, '', `/staff-login?next=${encodeURIComponent(next)}`);
  afterEach(() => window.history.replaceState({}, '', '/'));

  it.each(BAD)('sends an admin to their dashboard for ?next=%j', (bad) => {
    withNext(bad);
    expect(staffDestination('admin')).toBe('/admin');
  });

  it('keeps a page of their own', () => {
    withNext('/psychologist/sessions?d=1');
    expect(staffDestination('psychologist')).toBe('/psychologist/sessions?d=1');
  });
});
