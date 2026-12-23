/** @jest-environment jsdom */
// Story 10.1 (requirement 7, koott-f side): Google returns ?code&state to the
// calendar callback; the page sends both to POST
// /psychologists/google-calendar/connect, where koott-b checks the state it signed.
import { StrictMode } from 'react';
import { render, waitFor } from '@testing-library/react';
import GoogleCalendarCallback from '@/app/auth/google-calendar/callback/page';
import { googleReturnScript } from '@/lib/googleReturn';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));
jest.mock('../../../../../contexts/AuthContext', () => ({ useAuth: () => ({ user: mockUser }) }));

const THERAPIST = { id: 'p1', role: 'psychologist' };
let mockUser;
/** Google's return, as the browser loads it: the <head> script first. */
const arrive = (query) => {
  window.history.replaceState({}, '', `/auth/google-calendar/callback${query}`);
  window.eval(googleReturnScript(false));
};

let calls;
beforeEach(() => {
  calls = [];
  mockUser = THERAPIST;
  global.fetch = jest.fn((url, init = {}) => {
    calls.push({ url: String(url), method: init.method, body: init.body ? JSON.parse(init.body) : null, headers: init.headers });
    return Promise.resolve({ ok: true, status: 200, headers: { get: () => null }, json: () => Promise.resolve({ success: true }) });
  });
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe('/auth/google-calendar/callback', () => {
  it('sends the code and the state Google returned', async () => {
    arrive('?code=4%2Fabc&state=signed.state.value');
    render(<GoogleCalendarCallback />);
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0].url).toMatch(/\/psychologists\/google-calendar\/connect$/);
    expect(calls[0].method).toBe('POST');
    expect(calls[0].body).toMatchObject({ code: '4/abc', state: 'signed.state.value' });
    // Story 10.2: the session cookie goes along; no token in a header.
    expect(JSON.stringify(calls[0].headers || {})).not.toMatch(/authorization/i);
  });

  it('sends nothing without a code', async () => {
    arrive('?state=s');
    const { findByText } = render(<GoogleCalendarCallback />);
    await findByText('No authorization code received');
    expect(calls).toHaveLength(0);
  });

  it('says what Google refused', async () => {
    arrive('?error=access_denied&state=s');
    const { findByText } = render(<GoogleCalendarCallback />);
    await findByText('Authorization failed: access_denied');
    expect(calls).toHaveLength(0);
  });

  it('waits for the sign-in with nothing in the address or on the page, then sends once', async () => {
    mockUser = null;
    arrive('?code=4%2Fabc&state=signed.state.value');
    const page = () => <StrictMode><GoogleCalendarCallback /></StrictMode>;
    const { rerender, findByText } = render(page());
    expect(window.location.href).toBe('http://localhost/auth/google-calendar/callback');
    expect(Object.getOwnPropertyNames(window).filter((k) => /koott/i.test(k))).toEqual([]);
    expect(calls).toHaveLength(0);
    mockUser = THERAPIST;
    rerender(page());
    await findByText('Successfully Connected!');
    mockUser = { ...THERAPIST };
    rerender(page());
    expect(calls.map((c) => c.body.code)).toEqual(['4/abc']);
  });
});
