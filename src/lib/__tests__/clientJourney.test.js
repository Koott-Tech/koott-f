import {
  hasInAppHistory, matchesConcern, packLeftToBook, pendingLoginAction, profileTabPath, therapistProfileHref,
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
