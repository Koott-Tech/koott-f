/** @jest-environment jsdom */
import { afterLoginPath, freshLoginTarget, loginBackTarget, loginEntryScript, loginPageHref } from '../loginEntry';

// Story 3.4, requirement 8: a sign-in link opened as the first Koott page in the tab
// shows the full-page /login; inside Koott the sheet opens as today. Back on /login
// goes to the previous Koott page, else Home.

const ORIGIN = 'https://www.koott.in';
const win = ({ canGoBack, referrer = '' } = {}) => ({
  navigation: canGoBack === undefined ? undefined : { canGoBack },
  document: { referrer },
  location: { origin: ORIGIN },
});

describe('the fresh-visit rule', () => {
  it('?login=1 with no Koott page behind it goes to /login, keeping next', () => {
    expect(freshLoginTarget({ search: '?login=1', hasHistory: false })).toBe('/login');
    expect(freshLoginTarget({ search: '?login=1&next=%2Fadmin%2Fbookings', hasHistory: false }))
      .toBe('/login?next=%2Fadmin%2Fbookings');
  });

  it('inside Koott (a page behind it) the sheet opens: no redirect', () => {
    expect(freshLoginTarget({ search: '?login=1&next=/admin', hasHistory: true })).toBeNull();
  });

  it('pages without ?login=1 are left alone', () => {
    expect(freshLoginTarget({ search: '', hasHistory: false })).toBeNull();
    expect(freshLoginTarget({ search: '?login=0', hasHistory: false })).toBeNull();
    expect(freshLoginTarget({ search: '?q=anxiety', hasHistory: false })).toBeNull();
  });

  it('loginPageHref', () => {
    expect(loginPageHref('')).toBe('/login');
    expect(loginPageHref('/tasks/open?id=t1')).toBe('/login?next=%2Ftasks%2Fopen%3Fid%3Dt1');
  });
});

describe('the <head> script follows the same rule', () => {
  const run = ({ path = '/', search = '', canGoBack, referrer = '' }) => {
    const replace = jest.fn();
    const fakeWindow = {
      navigation: canGoBack === undefined ? undefined : { canGoBack },
      location: { pathname: path, search, origin: ORIGIN, replace },
    };
    const fakeDocument = { referrer };
    new Function('window', 'location', 'document', loginEntryScript())(fakeWindow, fakeWindow.location, fakeDocument);
    return { replace, flagged: fakeWindow.__koottToLogin === true };
  };

  it('a first page with ?login=1 is replaced by /login, before the splash', () => {
    const { replace, flagged } = run({ search: '?login=1&next=%2Fadmin%2Fbookings', canGoBack: false });
    expect(replace).toHaveBeenCalledWith('/login?next=%2Fadmin%2Fbookings');
    expect(flagged).toBe(true);
  });

  it('with a Koott page behind it (Navigation API or a same-site referrer): no redirect', () => {
    expect(run({ search: '?login=1', canGoBack: true }).replace).not.toHaveBeenCalled();
    expect(run({ search: '?login=1', referrer: `${ORIGIN}/faq` }).replace).not.toHaveBeenCalled();
  });

  it('another site as referrer counts as a fresh visit', () => {
    expect(run({ search: '?login=1', referrer: 'https://www.google.com/' }).replace).toHaveBeenCalledWith('/login');
  });

  it('not on /login itself, and not without ?login=1', () => {
    expect(run({ path: '/login', search: '?login=1', canGoBack: false }).replace).not.toHaveBeenCalled();
    expect(run({ search: '', canGoBack: false }).replace).not.toHaveBeenCalled();
  });
});

describe("Back on /login", () => {
  it('goes back when there is a Koott page behind it', () => {
    expect(loginBackTarget(win({ canGoBack: true }))).toBe('back');
    expect(loginBackTarget(win({ referrer: `${ORIGIN}/blog` }))).toBe('back');
  });

  it('falls back to Home on a fresh visit; never another site', () => {
    expect(loginBackTarget(win({ canGoBack: false }))).toBe('/');
    expect(loginBackTarget(win({ referrer: 'https://www.google.com/' }))).toBe('/');
    expect(loginBackTarget(win())).toBe('/');
    expect(loginBackTarget(undefined)).toBe('/');
  });
});

describe('after signing in on /login', () => {
  it('a client goes to next when it is a Koott page, else Home', () => {
    expect(afterLoginPath({ role: 'client', next: '/profile/sessions', origin: ORIGIN })).toEqual({ path: '/profile/sessions', staff: false });
    expect(afterLoginPath({ role: 'client', next: 'https://evil.example/x', origin: ORIGIN })).toEqual({ path: '/', staff: false });
    expect(afterLoginPath({ role: 'client', next: '', origin: ORIGIN })).toEqual({ path: '/', staff: false });
  });

  it('never back to /login itself', () => {
    expect(afterLoginPath({ role: 'client', next: '/login?next=/x', origin: ORIGIN })).toEqual({ path: '/', staff: false });
  });

  it('staff: their page in next, else their dashboard (as today)', () => {
    expect(afterLoginPath({ role: 'admin', next: '/admin/bookings', origin: ORIGIN })).toEqual({ path: '/admin/bookings', staff: true });
    expect(afterLoginPath({ role: 'psychologist', next: '/admin/bookings', origin: ORIGIN }).staff).toBe(true);
    expect(afterLoginPath({ role: 'psychologist', next: '/admin/bookings', origin: ORIGIN }).path).not.toBe('/admin/bookings');
  });
});
