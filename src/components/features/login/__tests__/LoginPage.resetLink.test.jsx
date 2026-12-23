/** @jest-environment jsdom */
// Story 5.10: /login opened with the link of the password email. The real page, form,
// AuthContext and API client; only fetch, the router and the analytics are stand-ins.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { AuthProvider } from '@/contexts/AuthContext';
import { RESET_LINK_EVENT } from '@/lib/resetLink';
import { RESET_WORDS } from '@/lib/passwordReset';
import { resetSheetHistoryForTests } from '@/lib/sheetHistory';
import LoginPage from '../LoginPage';

const mockGoOn = jest.fn();
jest.mock('../../../../lib/loginEntry', () => ({ afterLoginPath: (o) => { mockGoOn(o.role); return { path: '#gone-on' }; } }));
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }) }));
jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn() }));
jest.mock('../../../../analytics', () => ({
  identifyUser: jest.fn(), resetUser: jest.fn(), identifyVisitor: jest.fn(), trackPopup: jest.fn(), track: jest.fn(), analyticsContext: () => null,
}));

const TOKEN = 'made-up-token-0123456789abcdef';
const OTHER = 'second-made-up-token-456789';
const PASSWORD = 'Made-up-Pa55!';
const USER = { id: 'u1', role: 'client', email: 'asha@example.test' };
const DONE = [200, { success: true, message: 'ok' }];
const BAD = [400, { success: false, message: 'This link has expired.', error: 'RESET_LINK_INVALID', statusCode: 400, code: 'BAD_REQUEST' }];

let resets; // the answers to come, in order: [status, body], 'lost', or a promise of one
let profile;
let login;
let calls;
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  resetSheetHistoryForTests();
  window.history.replaceState(null, '', '/login');
  mockGoOn.mockClear();
  resets = [];
  calls = [];
  profile = [200, { success: true, data: { user: USER } }];
  global.fetch = jest.fn(async (url, init = {}) => {
    const path = String(url).replace(process.env.NEXT_PUBLIC_API_URL, '');
    calls.push({ path, body: init.body ? JSON.parse(init.body) : null });
    const next = path === '/auth/profile' ? profile : path === '/auth/login' ? login : path === '/auth/reset-password' ? await resets.shift() : [200, { success: true, data: null }];
    if (next === 'lost') throw new TypeError('Failed to fetch');
    const text = JSON.stringify(next[1]);
    return { ok: next[0] < 300, status: next[0], statusText: '', headers: { get: () => null }, json: async () => JSON.parse(text), text: async () => text };
  });
});
afterEach(() => { delete window.__koottTakeResetToken; delete global.fetch; jest.restoreAllMocks(); });

const give = (token) => { window.__koottTakeResetToken = () => { delete window.__koottTakeResetToken; return token; }; };
const open = async (token, { signedIn = false } = {}) => {
  if (signedIn) {
    localStorage.setItem('userData', JSON.stringify(USER));
    localStorage.setItem('authRememberUntil', String(Date.now() + 86_400_000));
  }
  if (token !== undefined) give(token);
  await act(async () => { render(<AuthProvider><LoginPage /></AuthProvider>); });
};
const field = (name) => screen.getByPlaceholderText(name);
const save = async (password = PASSWORD) => {
  fireEvent.change(field('New password'), { target: { value: password } });
  fireEvent.change(field('Confirm new password'), { target: { value: password } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Reset Password' })); });
};
const sent = () => calls.filter((c) => c.path === '/auth/reset-password').map((c) => c.body);
const emailSignIn = () => screen.queryByPlaceholderText('Password');
const press = (name) => act(async () => { fireEvent.click(screen.getByRole('button', { name })); });
const settle = (ms = 20) => act(async () => { await new Promise((r) => { setTimeout(r, ms); }); });
const later = () => { let answer; resets = [new Promise((r) => { answer = r; })]; return (a) => act(async () => { answer(a); }); };
const profileCalls = () => calls.filter((c) => c.path === '/auth/profile').length;

/** Is `secret` still in a prop, a state or a ref of what React shows now? */
const held = (secret) => {
  const seen = new WeakSet();
  const has = (v) => {
    if (typeof v === 'string') return v.includes(secret);
    if (!v || typeof v !== 'object' || v instanceof Node || v === window || seen.has(v)) return false;
    seen.add(v);
    return Object.entries(v).some(([k, x]) => !['alternate', 'return', '_owner', 'stateNode', 'updateQueue', 'dependencies'].includes(k) && has(x));
  };
  const box = document.querySelector('[data-login-page]').parentElement;
  return has(box[Object.keys(box).find((k) => k.startsWith('__reactContainer'))].stateNode.current);
};

it('without a token: the phone form, no email panel', async () => {
  await open();
  expect(document.querySelector('[data-email-panel]')).toBeNull();
  expect(screen.getByRole('heading', { name: 'Enter your WhatsApp number' })).toBeInTheDocument();
});

it('the link’s form has no word about a code or another link', async () => {
  await open(TOKEN);
  expect(field('New password')).toBeInTheDocument();
  expect(screen.queryByText(RESET_WORDS.orLink)).toBeNull();
});

it('without a token somebody signed in is sent on at once', async () => {
  await open(undefined, { signedIn: true });
  await waitFor(() => expect(mockGoOn).toHaveBeenCalledWith('client'));
});

it('with a token: the new password without the OTP box; stored: the success line on the email sign-in', async () => {
  await open(TOKEN);
  expect(screen.queryByPlaceholderText(/OTP/)).toBeNull();
  expect(document.body.innerHTML).not.toContain(TOKEN);
  resets = [DONE];
  await save();
  expect(sent()).toEqual([{ token: TOKEN, newPassword: PASSWORD }]);
  expect(screen.getByRole('status')).toHaveTextContent('Password reset successfully! You can now log in.');
  expect(emailSignIn()).toHaveValue('');
  expect(field('Email')).toHaveFocus();
  expect(calls.some((c) => c.path === '/auth/login')).toBe(false);
});

it('the two passwords must be the same and good before anything is sent', async () => {
  await open(TOKEN);
  fireEvent.change(field('New password'), { target: { value: 'short' } });
  expect(screen.getByText('Password must include:')).toBeInTheDocument();
  fireEvent.change(field('New password'), { target: { value: PASSWORD } });
  fireEvent.change(field('Confirm new password'), { target: { value: `${PASSWORD}x` } });
  expect(screen.getByRole('button', { name: 'Reset Password' })).toBeDisabled();
  fireEvent.submit(field('New password').closest('form'));
  expect(screen.getByRole('alert')).toHaveTextContent('Passwords do not match');
  expect(sent()).toEqual([]);
});

it('two submits at the same moment send once', async () => {
  await open(TOKEN);
  let answer;
  resets = [new Promise((r) => { answer = r; }), DONE];
  await save();
  await act(async () => { fireEvent.submit(field('New password').closest('form')); });
  await act(async () => { answer(DONE); });
  expect(sent()).toHaveLength(1);
});

it('a refused password: the message and the reasons; the form and the token stay', async () => {
  await open(TOKEN);
  resets = [[400, { success: false, message: 'Password does not meet requirements', error: ['Too common', 'Used before'] }], DONE];
  await save();
  const alert = screen.getByRole('alert');
  expect(alert).toHaveTextContent('Password does not meet requirements');
  expect(within(alert).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Too common', 'Used before']);
  await save('Another-Pa55!');
  expect(sent()[1]).toEqual({ token: TOKEN, newPassword: 'Another-Pa55!' });
  expect(emailSignIn()).toBeInTheDocument();
});

it('a limit: its message, and the form stays', async () => {
  await open(TOKEN);
  resets = [[429, { message: 'Too many attempts.' }]];
  await save();
  expect(screen.getByRole('alert')).toHaveTextContent('Too many attempts.');
  expect(field('New password')).toBeInTheDocument();
});

it('a link koott-b refuses: its message, and "Forgot password" one tap away', async () => {
  await open(TOKEN);
  resets = [BAD];
  await save();
  expect(screen.getByRole('alert').textContent).toBe('This link has expired.');
  expect(screen.queryByPlaceholderText('New password')).toBeNull();
  const forgot = screen.getByRole('button', { name: 'Forgot password?' });
  expect(forgot).toHaveFocus();
  fireEvent.click(forgot);
  expect(field('Email address')).toHaveFocus();
  expect(screen.getByRole('button', { name: 'Send OTP' })).toBeInTheDocument();
});

it('a token that cannot be right: told at once, nothing sent, the same way on', async () => {
  await open('');
  expect(screen.getByRole('alert')).toHaveTextContent(RESET_WORDS.badLink);
  expect(screen.getByRole('button', { name: 'Forgot password?' })).toHaveFocus();
  expect(calls).toEqual([]);
});

it('no answer: says the password may be stored; the second try says to sign in first', async () => {
  await open(TOKEN);
  resets = ['lost', BAD];
  await save();
  expect(screen.getByRole('alert')).toHaveTextContent(RESET_WORDS.unsure);
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Reset Password' })); });
  expect(sent()).toHaveLength(2);
  expect(screen.getByRole('alert').textContent).toBe(`${RESET_WORDS.signInFirst} This link has expired.`);
  expect(screen.getByRole('button', { name: 'Back to login' })).toHaveFocus();
  fireEvent.click(screen.getByRole('button', { name: 'Back to login' }));
  expect(emailSignIn()).toBeInTheDocument();
});

it('an answer with the token in it is not shown', async () => {
  await open(TOKEN);
  resets = [[400, { success: false, message: `Bad token ${TOKEN}` }]];
  await save();
  expect(document.body.innerHTML).not.toContain(TOKEN);
  expect(screen.getByRole('alert')).toHaveTextContent(RESET_WORDS.failed);
});

it('a second link in the same tab starts afresh with its own token', async () => {
  await open(TOKEN);
  resets = [BAD, DONE];
  await save();
  give(OTHER);
  // The new history entry closes the first link's form (lib/sheetHistory); the second's stays.
  await act(async () => {
    window.dispatchEvent(new Event(RESET_LINK_EVENT));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  });
  expect(screen.queryByRole('alert')).toBeNull();
  expect(field('New password')).toHaveValue('');
  await save();
  expect(sent().map((b) => b.token)).toEqual([TOKEN, OTHER]);
});

it('a link where /login is already open: the entry under the form has what Next.js needs, or Back would reload', async () => {
  const page = { __NA: true, tree: 'made up' };
  window.history.replaceState(page, '', '/login');
  await open();
  window.history.pushState({}, '', '/login'); // the link's own entry, which Next.js has not written to yet
  give(TOKEN);
  await act(async () => { window.dispatchEvent(new Event(RESET_LINK_EVENT)); });
  expect(field('New password')).toBeVisible();
  const answer = later();
  await save();
  const seen = [];
  const look = (e) => seen.push(e.state);
  window.addEventListener('popstate', look, true);
  resetSheetHistoryForTests(); // so the pop is only looked at
  act(() => { window.history.back(); });
  await settle(80);
  window.removeEventListener('popstate', look, true);
  expect(seen).toEqual([page]);
  await answer(DONE);
});

describe('while the reset runs', () => {
  const tries = [
    ['✕', () => press('Close')],
    ['Esc', () => act(async () => { fireEvent.keyDown(window, { key: 'Escape' }); })],
    ['a click beside the panel', () => act(async () => { fireEvent.click(document.querySelector('[data-email-panel]')); })],
    ['Back', async () => { act(() => { window.history.back(); }); await settle(80); }],
    ['Back to login', () => press('Back to login')],
  ];
  it.each(tries)('%s does not close it: nobody is sent on, and the result is shown', async (_, leave) => {
    await open(TOKEN, { signedIn: true });
    const answer = later();
    await save();
    const before = profileCalls();
    await leave();
    await leave();
    expect(field('New password')).toHaveValue(PASSWORD);
    expect(mockGoOn).not.toHaveBeenCalled();
    expect(profileCalls()).toBe(before); // asking about the sign-in now would be too early
    profile = [401, { success: false, message: 'Session ended' }];
    await answer(DONE);
    expect(screen.getByRole('status')).toHaveTextContent(RESET_WORDS.done);
    await waitFor(() => expect(localStorage.getItem('userData')).toBeNull());
    // And the same way closes it now.
    if (_ !== 'Back to login') {
      await leave();
      await waitFor(() => expect(document.querySelector('[data-email-panel]')).toBeNull());
    }
    expect(mockGoOn).not.toHaveBeenCalled();
  });

  it('✕ and "Back to login" are locked, and open again after the answer', async () => {
    await open(TOKEN);
    const answer = later();
    await save();
    for (const name of ['Close', 'Back to login']) expect(screen.getByRole('button', { name })).toBeDisabled();
    await answer([429, { success: false, message: 'Too many attempts.', code: 'RATE_LIMITED' }]);
    for (const name of ['Close', 'Back to login']) expect(screen.getByRole('button', { name })).toBeEnabled();
  });

  it.each([['it is done', DONE], ['none comes', [504, {}]]])('a second link takes its place and is closed: nobody is sent on before the first answer (%s)', async (_, first) => {
    await open(TOKEN, { signedIn: true });
    const answer = later();
    await save();
    give(OTHER);
    await act(async () => { window.dispatchEvent(new Event(RESET_LINK_EVENT)); });
    await press('Close');
    await settle();
    expect(document.querySelector('[data-email-panel]')).toBeNull();
    expect(mockGoOn).not.toHaveBeenCalled();
    profile = [401, { success: false, message: 'Session ended' }];
    await answer(first);
    await waitFor(() => expect(localStorage.getItem('userData')).toBeNull());
    expect(mockGoOn).not.toHaveBeenCalled();
  });
});

it('koott-b is busy: its words, and the form as typed for the next try', async () => {
  await open(TOKEN);
  const message = 'Many people are signing in right now. Please try again in a few seconds.';
  resets = [[503, { success: false, message, code: 'PASSWORDS_BUSY' }], BAD];
  await save();
  expect(screen.getByRole('alert').textContent).toBe(message);
  expect(field('New password')).toHaveValue(PASSWORD);
  await press('Reset Password');
  // Nothing was stored, so nobody is told to try signing in first.
  expect(screen.getByRole('alert').textContent).toBe('This link has expired.');
});

it('no reasons of an earlier refusal under a later message', async () => {
  await open(TOKEN);
  const message = 'Password does not meet requirements';
  resets = [[400, { success: false, message, error: ['Too common'] }], [400, { success: false, message }], [400, { success: false, message, error: ['Used before'] }], [429, { success: false, message: 'Too many attempts.' }]];
  const reasons = () => within(screen.getByRole('alert')).queryAllByRole('listitem').map((li) => li.textContent);
  const seen = [];
  for (let i = 0; i < 4; i += 1) {
    await save();
    seen.push(reasons());
  }
  expect(seen).toEqual([['Too common'], [], ['Used before'], []]);
  // Nor under one of the form's own.
  resets = [[400, { success: false, message, error: ['Too common'] }]];
  await save();
  fireEvent.change(field('Confirm new password'), { target: { value: `${PASSWORD}x` } });
  fireEvent.submit(field('New password').closest('form'));
  expect(screen.getByRole('alert').textContent).toBe('Passwords do not match');
});

describe('what was typed, and the token, are gone from the page', () => {
  /** On to the step with the code, which has the same two password fields. */
  const codeStep = async () => {
    fireEvent.change(field('Email address'), { target: { value: USER.email } });
    await press('Send OTP');
    expect(field('New password')).toHaveValue('');
    expect(field('Confirm new password')).toHaveValue('');
  };
  it.each([
    ['after "Back to login"', [], async () => { await press('Back to login'); await press('Forgot password?'); }],
    ['after a dead link', [BAD], async () => { await press('Forgot password?'); }],
    ['after use', [DONE], async () => { await press('Forgot password?'); }],
  ])('%s', async (_, answers, leave) => {
    await open(TOKEN);
    if (answers.length) {
      resets = answers;
      await save();
    } else {
      fireEvent.change(field('New password'), { target: { value: PASSWORD } });
      fireEvent.change(field('Confirm new password'), { target: { value: PASSWORD } });
      expect([held(TOKEN), held(PASSWORD)]).toEqual([true, true]); // the check itself finds them
    }
    await leave();
    await codeStep();
    expect([held(TOKEN), held(PASSWORD)]).toEqual([false, false]);
  });
});

it('a waiting sign-in message is not used up under the link', async () => {
  localStorage.setItem('auth_error', 'Your session has expired.');
  await open(TOKEN);
  expect(document.body).not.toHaveTextContent('Your session has expired.');
  expect(localStorage.getItem('auth_error')).toBe('Your session has expired.');
});

describe('after a reload the token is gone', () => {
  const reload = async (options) => {
    cleanup();
    resetSheetHistoryForTests();
    await open(undefined, options);
  };
  it('asks for the link again, on every reload until the form is closed', async () => {
    await open(TOKEN);
    expect(JSON.stringify(window.history.state)).not.toContain(TOKEN);
    for (let i = 0; i < 2; i += 1) {
      await reload();
      expect(screen.getByText('Please open the link in your email again.')).toHaveClass('text-xs', 'text-gray-600');
      expect(screen.getByRole('button', { name: 'Forgot password?' })).toHaveAccessibleDescription(RESET_WORDS.openAgain);
      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.queryByPlaceholderText('New password')).toBeNull();
    }
    await press('Close');
    await reload();
    expect(document.querySelector('[data-email-panel]')).toBeNull();
  });

  it('somebody signed in here is not sent on over it, only when it is closed', async () => {
    await open(TOKEN, { signedIn: true });
    await reload({ signedIn: true });
    await settle();
    expect(screen.getByText(RESET_WORDS.openAgain)).toBeInTheDocument();
    expect(mockGoOn).not.toHaveBeenCalled();
    await press('Close');
    await waitFor(() => expect(mockGoOn).toHaveBeenCalledWith('client'));
  });

  it.each([
    ['the reset is done', [DONE], async () => {}],
    ['the link is dead', [BAD], async () => {}],
    ['"Back to login"', [], () => press('Back to login')],
    ['the form is closed', [], () => press('Close')],
    ['Back closed it', [], async () => { act(() => { window.history.back(); }); await settle(80); }],
    ['Back closed it, and Forward', [], async () => { act(() => { window.history.back(); }); await settle(80); act(() => { window.history.forward(); }); await settle(80); }],
  ])('and says nothing once %s', async (_, answers, then) => {
    await open(TOKEN);
    if (answers.length) {
      resets = answers;
      await save();
    }
    await then();
    await reload();
    expect(document.querySelector('[data-email-panel]')).toBeNull();
  });

  it.each(['Back to login', 'Forgot password?'])('nor after "%s" under the line', async (name) => {
    await open(TOKEN);
    await reload();
    await press(name);
    expect(screen.queryByText(RESET_WORDS.openAgain)).toBeNull();
    await reload();
    expect(document.querySelector('[data-email-panel]')).toBeNull();
  });
});

describe('the email sign-in after the reset', () => {
  const signIn = async (answer) => {
    login = answer;
    fireEvent.change(field('Email'), { target: { value: USER.email } });
    fireEvent.change(emailSignIn(), { target: { value: PASSWORD } });
    await press('Sign in');
  };
  beforeEach(async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {}); // jsdom has no reload
    await open(TOKEN);
    resets = [DONE];
    await save();
  });

  it('a failed one: its message, and the line about the reset is gone', async () => {
    expect(screen.getByRole('status')).toHaveTextContent(RESET_WORDS.done);
    await signIn([429, { success: false, message: 'Too many attempts.' }]);
    expect(screen.getByRole('alert')).toHaveTextContent('Too many attempts.');
    expect(screen.queryByText(RESET_WORDS.done)).toBeNull();
  });

  it('a good one: on, without another question about the sign-in it just made', async () => {
    const before = profileCalls();
    await signIn([200, { success: true, data: { user: USER } }]);
    await waitFor(() => expect(mockGoOn).toHaveBeenCalledWith('client'));
    expect(profileCalls()).toBe(before);
  });
});

describe('somebody is signed in here', () => {
  it('is not sent on before the form is closed', async () => {
    await open(TOKEN, { signedIn: true });
    await act(async () => { await new Promise((r) => { setTimeout(r, 20); }); });
    expect(mockGoOn).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(mockGoOn).toHaveBeenCalledWith('client'));
  });

  it('with the same account: the 401 ends at the email sign-in, with no error left behind', async () => {
    await open(TOKEN, { signedIn: true });
    resets = [DONE];
    profile = [401, { success: false, message: 'Session ended' }];
    await save();
    await waitFor(() => expect(localStorage.getItem('userData')).toBeNull());
    expect(emailSignIn()).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(localStorage.getItem('auth_error')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await act(async () => { await new Promise((r) => { setTimeout(r, 20); }); });
    expect(mockGoOn).not.toHaveBeenCalled();
  });

  it('with the same account, which koott-b notices late: asked again before anybody is sent on', async () => {
    await open(TOKEN, { signedIn: true });
    resets = [DONE];
    await save();
    profile = [401, { success: false, message: 'Session ended' }];
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(localStorage.getItem('userData')).toBeNull());
    expect(mockGoOn).not.toHaveBeenCalled();
  });

  it('and a try got no answer: asked before anybody is sent on', async () => {
    await open(TOKEN, { signedIn: true });
    resets = ['lost'];
    await save();
    profile = [401, { success: false, message: 'Session ended' }];
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(localStorage.getItem('userData')).toBeNull());
    expect(mockGoOn).not.toHaveBeenCalled();
  });

  it('as a different person: stays signed in, sees the email sign-in, and goes on when it is closed', async () => {
    await open(TOKEN, { signedIn: true });
    resets = [DONE];
    await save();
    await act(async () => { await new Promise((r) => { setTimeout(r, 20); }); });
    expect(emailSignIn()).toBeInTheDocument();
    expect(mockGoOn).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem('userData'))).toEqual(USER);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(mockGoOn).toHaveBeenCalledWith('client'));
  });
});

describe('the old form with the OTP', () => {
  const toOtp = async () => {
    await open();
    const another = () => fireEvent.click(screen.getByRole('button', { name: 'Try another way' }));
    another();
    another();
    fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }));
    fireEvent.change(field('Email address'), { target: { value: USER.email } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Send OTP' })); });
    fireEvent.change(field('OTP code (6 digits)'), { target: { value: '123456' } });
  };
  beforeEach(() => { jest.spyOn(console, 'error').mockImplementation(() => {}); });

  it('says that the email may have a link instead', async () => {
    await toOtp();
    expect(field('OTP code (6 digits)')).toHaveAccessibleDescription('If the email has a link, use that.');
  });

  it.each([
    ['koott-b’s one answer', 'Invalid or expired OTP', { error: 'INVALID_OTP' }],
    ['with the tries that are left, as before', 'Invalid OTP code', { error: 'INVALID_OTP', attemptsLeft: 4 }],
  ])('a refused code, %s: its message, and everything typed stays for the next try', async (_, message, more) => {
    await toOtp();
    resets = [[400, { success: false, message, statusCode: 400, code: 'BAD_REQUEST', ...more }], DONE];
    await save();
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/INVALID|BAD_REQUEST|undefined/);
    expect(field('OTP code (6 digits)')).toHaveValue('123456');
    expect(field('New password')).toHaveValue(PASSWORD);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Reset Password' })); });
    expect(sent()).toHaveLength(2);
    expect(screen.getByText('Password reset successfully! You can now log in.')).toBeInTheDocument();
  });

  it('a refused new password: the code stays, and nothing says it is used up', async () => {
    await toOtp();
    resets = [[400, { success: false, message: 'Password does not meet requirements', error: ['Too common'], statusCode: 400, code: 'BAD_REQUEST' }], DONE];
    await save();
    expect(screen.getByText('Password does not meet requirements')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/new code|used/i);
    await save('Another-made-up-Pa55!');
    expect(sent()[1]).toEqual({ email: USER.email, otp: '123456', newPassword: 'Another-made-up-Pa55!' });
  });

  it('sends { email, otp, newPassword } as before', async () => {
    await toOtp();
    resets = [DONE];
    await save();
    expect(sent()).toEqual([{ email: USER.email, otp: '123456', newPassword: PASSWORD }]);
    expect(screen.getByText('Password reset successfully! You can now log in.')).toBeInTheDocument();
  });

  it('shows the reasons for a refused password, and never a bare code', async () => {
    await toOtp();
    resets = [
      [400, { success: false, message: 'Password does not meet requirements', error: ['Too common'] }],
      [400, { success: false, message: 'That code is wrong.', error: 'OTP_WRONG' }],
      [400, { success: false, error: 'OTP_WRONG' }],
    ];
    await save();
    expect(screen.getByText('Password does not meet requirements')).toBeInTheDocument();
    expect(screen.getByText('Too common')).toBeInTheDocument();
    await save();
    expect(screen.getByText('That code is wrong.')).toBeInTheDocument();
    expect(screen.queryByText('Too common')).toBeNull();
    await save();
    expect(screen.getByText(RESET_WORDS.failed)).toBeInTheDocument();
    expect(screen.queryByText(/OTP_WRONG/)).toBeNull();
  });
});
