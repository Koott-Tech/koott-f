/** @jest-environment jsdom */
// Story 7.2 (parallel AWS): no login code arrives. The answers are koott-b's own, as its real
// route gave them with a stand-in for Interakt: WHATSAPP_SEND_OTP=off and a template that is not
// approved answer the same 502; a message whose fate is not known answers like one that was
// sent; SMS has no provider (503). Everyone here is made up.
import { act, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import AuthModal from '@/components/features/login/AuthModal';
import { AuthProvider } from '@/contexts/AuthContext';
import { resetSheetHistoryForTests } from '@/lib/sheetHistory';
import LoginPage from '../LoginPage';

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
const mockGoOn = jest.fn();
jest.mock('../../../../lib/loginEntry', () => ({ afterLoginPath: (o) => { mockGoOn(o.role); return { path: '#gone-on' }; } }));
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }) }));
jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn() }));
jest.mock('../../../../analytics', () => ({
  identifyUser: jest.fn(), resetUser: jest.fn(), identifyVisitor: jest.fn(), trackPopup: jest.fn(), track: jest.fn(), analyticsContext: () => null,
}));

const NOT_SENT = 'We could not send the code on WhatsApp. Please check the number is on WhatsApp and try again.';
const NO_SMS = 'Text messages are not available yet. Please use WhatsApp.';
const WAIT = 'Please wait 30 seconds before asking for a new code.';
const SENT = [200, { success: true, data: { phone: '+919800000002', expiresAt: '2027-01-12T10:05:00Z', resendAfter: 30, channel: 'whatsapp' } }];
const REFUSED = [502, { success: false, message: NOT_SENT }];
const SMS = [503, { success: false, message: NO_SMS, code: 'SMS_UNAVAILABLE' }];
const USER = { id: 'u1', role: 'client', email: 'asha@example.test', profile: { phone_number: '+919800000002' } };
const PHONE = 'Enter your WhatsApp number';
const TEXTS = 'Enter your phone number';

let sends; // what /send answers, in order
let calls;
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  resetSheetHistoryForTests();
  window.history.replaceState(null, '', '/login');
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  mockGoOn.mockClear();
  sends = [];
  calls = [];
  jest.spyOn(console, 'log').mockImplementation(() => {});
  global.fetch = jest.fn(async (url, init = {}) => {
    const path = String(url).replace(process.env.NEXT_PUBLIC_API_URL, '');
    calls.push({ path, body: init.body ? JSON.parse(init.body) : null });
    const next = path === '/phone-verification/send' ? sends.shift()
      : path === '/auth/login' ? [200, { success: true, data: { user: USER } }]
        : path === '/auth/profile' ? [401, { success: false, message: 'no session' }] : [200, { success: true, data: null }];
    return { ok: next[0] < 300, status: next[0], statusText: '', headers: { get: () => null }, json: async () => next[1], text: async () => JSON.stringify(next[1]) };
  });
});
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); delete global.fetch; });

const asked = () => calls.filter((c) => c.path === '/phone-verification/send').map((c) => c.body.channel);
const press = async (name) => { await act(async () => { fireEvent.click(screen.getByRole('button', { name })); }); };
const number = () => fireEvent.change(screen.getByLabelText(/number \(\+91\)/i), { target: { value: '9800000002' } });
const heading = (name) => screen.queryByRole('heading', { name });

const PLACES = {
  'the full-page /login': () => <LoginPage />,
  'the login sheet': () => <AuthModal open preventReload onClose={() => {}} />,
};

describe.each(Object.entries(PLACES))('%s', (_, Place) => {
  const open = async () => { await act(async () => { render(<AuthProvider><Place /></AuthProvider>); }); number(); };

  it('b, c: off or not approved: koott-b\'s message, still at the number, and it can be tried again', async () => {
    await open();
    sends.push(REFUSED, SENT);
    await press('Continue');
    expect(screen.getByRole('alert')).toHaveTextContent(NOT_SENT);
    expect(heading(PHONE)).toBeInTheDocument();
    expect(screen.queryByLabelText('Digit 1 of 6')).toBeNull();
    expect(screen.getByLabelText(/number \(\+91\)/i)).toHaveValue('98000 00002');
    await press('Continue');
    expect(asked()).toEqual(['whatsapp', 'whatsapp']);
    expect(screen.getByLabelText('Digit 1 of 6')).toBeInTheDocument();
  });

  it('b, c, e: no WhatsApp and no SMS: "Try another way" still reaches email and password, which signs in', async () => {
    await open();
    sends.push(REFUSED, SMS);
    await press('Continue');
    await press('Try another way');
    expect(heading(TEXTS)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
    await press('Continue');
    expect(screen.getByRole('alert')).toHaveTextContent(NO_SMS);
    expect(heading(PHONE)).toBeInTheDocument(); // back on WhatsApp, the only one there is
    expect(asked()).toEqual(['whatsapp', 'sms']);

    await press('Try another way');
    await press('Try another way');
    fireEvent.change(screen.getByPlaceholderText('Email'), { target: { value: USER.email } });
    fireEvent.change(screen.getByPlaceholderText('Password'), { target: { value: 'Made-up-Pa55!' } });
    await act(async () => { fireEvent.submit(screen.getByPlaceholderText('Password').closest('form')); });
    expect(calls.find((c) => c.path === '/auth/login').body).toMatchObject({ email: USER.email });
    expect(JSON.parse(localStorage.getItem('userData') || sessionStorage.getItem('userData'))).toMatchObject({ role: 'client' });
  });

  it('b, c: a new person can sign up there too, with a mobile number, and "Forgot password" is there', async () => {
    await open();
    sends.push(REFUSED);
    await press('Continue');
    await press('Try another way');
    await press('Try another way');
    expect(screen.getByRole('button', { name: 'Forgot password?' })).toBeInTheDocument();
    await press('Sign up');
    expect(screen.getByPlaceholderText('Email *')).toBeInTheDocument();
    expect(document.querySelector('input[type="tel"]')).not.toBeNull();
  });

  it('d: not known: the code step as if it was sent; asked again too soon, koott-b\'s message', async () => {
    jest.useFakeTimers();
    await open();
    sends.push(SENT, [429, { success: false, message: WAIT, retryAfter: 30 }]);
    await press('Continue');
    expect(screen.getByLabelText('Digit 1 of 6')).toBeInTheDocument();
    expect(screen.getByText(/Resend code in/)).toHaveTextContent('00:30');
    await press('Change number');
    await press('Continue');
    expect(screen.getByRole('alert')).toHaveTextContent(WAIT);
  });

  it('b, c while asking for a new code: the message, the boxes stay, and both channels can be pressed', async () => {
    jest.useFakeTimers();
    await open();
    sends.push([200, { ...SENT[1], data: { ...SENT[1].data, resendAfter: 1 } }], REFUSED);
    await press('Continue');
    await act(async () => { jest.advanceTimersByTime(1000); });
    await press('WhatsApp');
    expect(screen.getByRole('alert')).toHaveTextContent(NOT_SENT);
    expect(screen.getByLabelText('Digit 1 of 6')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'WhatsApp' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'SMS' })).toBeEnabled();
  });
});
