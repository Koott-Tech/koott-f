/** @jest-environment jsdom */
// Story 10.1 (requirement 7, koott-f side): Google returns ?code&state to the
// calendar callback; the page sends both to POST
// /psychologists/google-calendar/connect, where koott-b checks the state it signed.
import { render, waitFor } from '@testing-library/react';
import GoogleCalendarCallback from '@/app/auth/google-calendar/callback/page';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
jest.mock('../../../../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'p1', role: 'psychologist' } }) }));

let calls;
beforeEach(() => {
  calls = [];
  global.fetch = jest.fn((url, init = {}) => {
    calls.push({ url: String(url), method: init.method, body: init.body ? JSON.parse(init.body) : null, headers: init.headers });
    return Promise.resolve({ ok: true, status: 200, headers: { get: () => null }, json: () => Promise.resolve({ success: true }) });
  });
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe('/auth/google-calendar/callback', () => {
  it('sends the code and the state Google returned', async () => {
    window.history.replaceState({}, '', '/auth/google-calendar/callback?code=4%2Fabc&state=signed.state.value');
    render(<GoogleCalendarCallback />);
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0].url).toMatch(/\/psychologists\/google-calendar\/connect$/);
    expect(calls[0].method).toBe('POST');
    expect(calls[0].body).toMatchObject({ code: '4/abc', state: 'signed.state.value' });
    // Story 10.2: the session cookie goes along; no token in a header.
    expect(JSON.stringify(calls[0].headers || {})).not.toMatch(/authorization/i);
  });

  it('sends nothing without a code', async () => {
    window.history.replaceState({}, '', '/auth/google-calendar/callback?state=s');
    const { findByText } = render(<GoogleCalendarCallback />);
    await findByText('No authorization code received');
    expect(calls).toHaveLength(0);
  });
});
