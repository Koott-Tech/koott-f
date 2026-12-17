import {
  JOIN_EARLY_MS, backStep, goBack, hasInAppHistory, joinLabel, matchesConcern, packLeftToBook, pendingLoginAction, profileTabPath, therapistProfileHref,
} from '@/lib/clientJourney';

const params = (q) => new URLSearchParams(q);

describe('profileTabPath (/profile?tab=)', () => {
  it('redirects a known tab to its page', () => {
    expect(profileTabPath(params('tab=receipts'))).toBe('/profile/receipts');
    expect(profileTabPath(params('tab=sessions'))).toBe('/profile/sessions');
  });

  it('sends the legacy tab=contact to Personal details', () => {
    expect(profileTabPath(params('tab=contact'))).toBe('/profile/profile');
  });

  it('stays on Account for an unknown or missing tab (no 404)', () => {
    expect(profileTabPath(params('tab=bogus'))).toBe('');
    expect(profileTabPath(params('tab=../admin'))).toBe('');
    expect(profileTabPath(params(''))).toBe('');
    expect(profileTabPath(null)).toBe('');
  });
});

describe('therapistProfileHref (session details therapist row)', () => {
  it("opens the therapist's service page by name slug", () => {
    expect(therapistProfileHref({ id: 'p1', first_name: 'Rahul', last_name: 'Nair' })).toBe('/service-page/rahul-nair');
  });

  it('falls back to the id when there is no name', () => {
    expect(therapistProfileHref({ id: 'a b' })).toBe('/therapist-profile?doctor=a%20b');
  });

  it('falls back to the list with no therapist at all', () => {
    expect(therapistProfileHref(null)).toBe('/book-malayali-psychologists');
  });
});

describe('matchesConcern (profile concern chips → list filter)', () => {
  const t = { area_of_expertise: ['Anxiety', ' Relationships '] };

  it('matches a listed concern, ignoring case and spaces', () => {
    expect(matchesConcern(t, 'anxiety')).toBe(true);
    expect(matchesConcern(t, 'RELATIONSHIPS')).toBe(true);
  });

  it('drops a therapist who does not list it, so an unknown concern shows the empty state', () => {
    expect(matchesConcern(t, 'sleep')).toBe(false);
    expect(matchesConcern({}, 'anxiety')).toBe(false);
  });

  it('matches everyone once the filter is cleared', () => {
    expect(matchesConcern(t, '')).toBe(true);
    expect(matchesConcern({}, '  ')).toBe(true);
  });
});

describe('pendingLoginAction (signed-out /profile → Home)', () => {
  const msg = 'Please log in to view your profile.';

  it('opens the login sheet for a signed-out visitor with a pending message', () => {
    expect(pendingLoginAction({ loading: false, signedIn: false, pending: msg })).toBe('open');
  });

  it('clears the message when already signed in', () => {
    expect(pendingLoginAction({ loading: false, signedIn: true, pending: msg })).toBe('clear');
  });

  it('waits while auth loads, and does nothing with no message', () => {
    expect(pendingLoginAction({ loading: true, signedIn: false, pending: msg })).toBeNull();
    expect(pendingLoginAction({ loading: false, signedIn: false, pending: null })).toBeNull();
  });
});

describe('hasInAppHistory (Account back button)', () => {
  const win = (extra) => ({ location: { origin: 'http://localhost:3000' }, document: { referrer: '' }, ...extra });

  it('trusts the Navigation API when present', () => {
    expect(hasInAppHistory(win({ navigation: { canGoBack: true } }))).toBe(true);
    expect(hasInAppHistory(win({ navigation: { canGoBack: false } }))).toBe(false);
  });

  it('without it, goes back only after a same-origin referrer', () => {
    expect(hasInAppHistory(win({ document: { referrer: 'http://localhost:3000/profile' } }))).toBe(true);
    expect(hasInAppHistory(win({ document: { referrer: 'https://google.com/' } }))).toBe(false);
  });

  it('opened from a deep link (no history, no referrer) does not go back, so Home', () => {
    expect(hasInAppHistory(win())).toBe(false);
    expect(hasInAppHistory(null)).toBe(false);
  });
});

describe('packLeftToBook (Account / session details "Left to use")', () => {
  it('counts sessions left to book, not left to complete: a booked single session leaves 0', () => {
    expect(packLeftToBook({ total_sessions: 1, remaining_sessions: 1, remaining_sessions_for_booking: 0 })).toBe(0);
  });

  it('a 3-pack with one session booked leaves 2', () => {
    expect(packLeftToBook({ total_sessions: 3, remaining_sessions: 3, remaining_sessions_for_booking: 2 })).toBe(2);
  });

  it('falls back to remaining_sessions on an older shape, and never goes below 0', () => {
    expect(packLeftToBook({ remaining_sessions: 2 })).toBe(2);
    expect(packLeftToBook({ remaining_sessions_for_booking: -1 })).toBe(0);
    expect(packLeftToBook(null)).toBe(0);
  });
});

describe('joinLabel (Account / session details Join button)', () => {
  const tz = 'Asia/Kolkata';
  // Session at 9:00 AM IST on Thu 3 Dec 2026 (03:30 UTC); Join opens 8:45 AM IST.
  const at = new Date('2026-12-03T03:30:00.000Z');
  const opens = at.getTime() - JOIN_EARLY_MS;

  it('says Join Session once it is open and there is a link', () => {
    expect(joinLabel({ at, now: opens, tz })).toBe('Join Session');
    expect(joinLabel({ at, now: at.getTime() + 10 * 60 * 1000, tz })).toBe('Join Session');
  });

  it('says the link is on its way when open but no link exists yet', () => {
    expect(joinLabel({ at, now: opens + 1000, tz, hasLink: false })).toBe('Link on its way');
  });

  it('gives the opening time, in the viewer zone, when it opens later the same day', () => {
    expect(joinLabel({ at, now: new Date('2026-12-03T00:30:00.000Z').getTime(), tz })).toBe('Join opens at 8:45 AM'); // 6:00 AM IST
    expect(joinLabel({ at, now: new Date('2026-12-03T00:30:00.000Z').getTime(), tz: 'Europe/London' })).toBe('Join opens at 3:15 AM');
  });

  it('says 15 min before when it opens on a later day', () => {
    expect(joinLabel({ at, now: new Date('2026-12-02T12:00:00.000Z').getTime(), tz })).toBe('Join opens 15 min before'); // 5:30 PM IST the day before
  });

  it('falls back to Join Session with no start time', () => {
    expect(joinLabel({ at: null })).toBe('Join Session');
    expect(joinLabel({ at: new Date('nope') })).toBe('Join Session');
  });
});

describe('backStep and goBack (story 3.12: Back always stays in Koott)', () => {
  const origin = 'https://www.koott.in';
  const win = (extra) => ({ location: { origin, href: `${origin}/profile/sessions/s1` }, document: { referrer: '' }, history: { state: null }, ...extra });
  const router = () => ({ back: jest.fn(), replace: jest.fn(), push: jest.fn() });

  it('with in-app history: one step back', () => {
    const w = win({ navigation: { canGoBack: true } });
    expect(backStep(w, '/profile/sessions')).toBe('back');
    const r = router();
    goBack(r, '/profile/sessions', w);
    expect(r.back).toHaveBeenCalledTimes(1);
    expect(r.replace).not.toHaveBeenCalled();
    expect(r.push).not.toHaveBeenCalled();
  });

  it('with no history (a fresh tab): the fallback, with a replace', () => {
    const w = win({ navigation: { canGoBack: false } });
    expect(backStep(w, '/profile/sessions')).toBe('/profile/sessions');
    const r = router();
    goBack(r, '/profile/sessions', w);
    expect(r.replace).toHaveBeenCalledWith('/profile/sessions');
    expect(r.back).not.toHaveBeenCalled();
    expect(r.push).not.toHaveBeenCalled();
  });

  it('arriving from another site (outside referrer, no Navigation API): the fallback', () => {
    const w = win({ document: { referrer: 'https://l.wa.me/' } });
    expect(backStep(w, '/book-malayali-psychologists')).toBe('/book-malayali-psychologists');
    const r = router();
    goBack(r, '/book-malayali-psychologists', w);
    expect(r.replace).toHaveBeenCalledWith('/book-malayali-psychologists');
    // A Koott referrer counts as in-app history.
    expect(backStep(win({ document: { referrer: `${origin}/` } }), '/x')).toBe('back');
  });

  it('a fallback that is not a Koott path goes Home, never another site', () => {
    const w = win({ navigation: { canGoBack: false } });
    expect(backStep(w, 'https://evil.example/phish')).toBe('/');
    expect(backStep(w, '//evil.example')).toBe('/');
    expect(backStep(w, '/\\evil.example')).toBe('/');
    expect(backStep(w, 'javascript:alert(1)')).toBe('/');
    expect(backStep(w, undefined)).toBe('/');
    expect(backStep(w, `${origin}/profile?x=1`)).toBe('/profile?x=1');
    const r = router();
    goBack(r, 'https://evil.example/phish', w);
    expect(r.replace).toHaveBeenCalledWith('/');
  });

  it('does nothing without a window or router (server)', () => {
    expect(() => goBack(null, '/', null)).not.toThrow();
    expect(backStep(null, '/profile')).toBe('/');
  });
});
