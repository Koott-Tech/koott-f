/** @jest-environment jsdom */
// Story 5.10: "New password…" for staff. The real API client over a made-up fetch.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockToast = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() });
jest.mock('../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));

import { mayGiveNewPassword, useNewPassword } from '../NewPassword';

const MADE = 'Made-up-Pa55!';
const ADMIN = { id: 'a1', role: 'admin' };
const CLIENT = { type: 'client', id: 'u1', name: 'Asha Menon' };

let answers;
let calls;
const logs = [];
beforeEach(() => {
  answers = [];
  calls = [];
  logs.length = 0;
  for (const how of ['log', 'info', 'warn', 'error', 'debug']) jest.spyOn(console, how).mockImplementation((...a) => logs.push(a));
  Object.values(mockToast).forEach((f) => f.mockReset?.());
  localStorage.setItem('userData', '{"id":"a1"}');
  global.fetch = jest.fn(async (url, init) => {
    calls.push([init.method, String(url).replace(process.env.NEXT_PUBLIC_API_URL, '')]);
    const next = await answers.shift();
    if (next === 'lost') throw new TypeError('Failed to fetch');
    return { ok: next[0] < 300, status: next[0], headers: { get: () => null }, json: async () => next[1] };
  });
});
afterEach(() => { expect(logs).toEqual([]); jest.restoreAllMocks(); delete global.fetch; localStorage.clear(); });

function Page({ me, target }) {
  const newPassword = useNewPassword(me);
  const action = newPassword.action(target);
  return (
    <>
      {action ? <button type="button" onClick={action.onAction}>{action.label}</button> : 'not offered'}
      {newPassword.dialogs}
    </>
  );
}
const ok = [200, { success: true, data: { tempPassword: MADE, email: 'asha@example.test' } }];
const ask = (me = ADMIN, target = CLIENT) => {
  render(<Page me={me} target={target} />);
  fireEvent.click(screen.getByRole('button', { name: 'New password…' }));
  return screen.getByRole('alertdialog', { name: `New password for ${target.name}?` });
};
const confirm = async (dialog) => { await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: 'New password' })); }); };

it('asks first, then shows the password once, and leaves it nowhere', async () => {
  answers = [ok];
  const dialog = ask();
  expect(dialog).toHaveTextContent('The old password stops working, and they are signed out everywhere.');
  expect(calls).toEqual([]);
  await confirm(dialog);
  expect(calls).toEqual([['POST', '/admin/users/u1/new-password']]);
  const shown = await screen.findByRole('dialog', { name: 'Temporary password' });
  expect(shown).toHaveTextContent('For asha@example.test. Copy it now: it is shown only once.');
  expect(within(shown).getByRole('textbox')).toHaveValue(MADE);
  expect(JSON.stringify([{ ...localStorage }, { ...sessionStorage }, window.location.href, Object.values(mockToast).map((f) => f.mock?.calls)])).not.toContain(MADE);
  fireEvent.click(within(shown).getByRole('button', { name: 'Done' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(document.body.innerHTML).not.toContain(MADE);
});

it('Cancel sends nothing', async () => {
  const dialog = ask();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(calls).toEqual([]);
});

it('a double tap sends once', async () => {
  let answer;
  answers = [new Promise((r) => { answer = r; }), ok];
  const button = within(ask()).getByRole('button', { name: 'New password' });
  await act(async () => { button.click(); button.click(); });
  await act(async () => { answer(ok); });
  expect(calls).toHaveLength(1);
});

it.each([
  ['an admin, a therapist', ADMIN, { type: 'psychologist', id: 'p1', name: 'Ravi' }, '/admin/psychologists/p1/new-password'],
  ['an admin, staff', ADMIN, { type: 'user', id: 'u2', name: 'Ravi' }, '/admin/users/u2/new-password'],
  ['HR, a therapist', { id: 'h1', role: 'hr' }, { type: 'psychologist', id: 'p1', name: 'Ravi' }, '/people/psychologist/p1/new-password'],
  ['HR, staff', { id: 'h1', role: 'hr' }, { type: 'user', id: 'u2', name: 'Ravi' }, '/people/user/u2/new-password'],
])('%s: the address for it', async (_, me, target, path) => {
  answers = [ok];
  await confirm(ask(me, target));
  expect(calls).toEqual([['POST', path]]);
});

it.each([
  [403, 'HIGHER_ROLE', 'This person has a higher role.'],
  [403, 'SUPERADMIN_ONLY', 'Only a superadmin can do this.'],
  [404, 'NOT_FOUND', 'Nobody found.'],
  [409, 'NO_LOGIN_EMAIL', 'There is no email to sign in with.'],
  [500, 'PASSWORD_NOT_SET', 'It was not saved.'],
])('%i %s: koott-b’s words; nobody is signed out', async (status, error, message) => {
  answers = [[status, { success: false, message, error }]];
  await confirm(ask());
  expect(mockToast.error.mock.calls).toEqual([[message]]);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  expect(localStorage.getItem('userData')).not.toBeNull();
});

it('a refusal with only a code gets our words', async () => {
  answers = [[404, { success: false, error: 'NOT_FOUND' }]];
  await confirm(ask());
  expect(mockToast.error).toHaveBeenCalledWith('Couldn’t make a new password.');
});

it.each([['nothing', 'lost'], ['a 504', [504, { message: 'Gateway timeout' }]], ['a 200 without one', [200, { success: true, data: {} }]]])('%s came back: the old one may be gone', async (_, answer) => {
  answers = [answer];
  await confirm(ask());
  expect(mockToast.error).toHaveBeenCalledWith('No answer came. The old password may have stopped working already: make a new one again.');
});

it('koott-b is busy: its words, nothing about an old password that may be gone', async () => {
  const message = 'Many people are signing in right now. Please try again in a few seconds.';
  answers = [[503, { success: false, message, code: 'PASSWORDS_BUSY' }], ok];
  const dialog = ask();
  await confirm(dialog);
  expect(mockToast.error.mock.calls).toEqual([[message]]);
  await confirm(dialog); // the question is still there for the next try
  expect(await screen.findByRole('dialog', { name: 'Temporary password' })).toBeInTheDocument();
});

it('nothing ever comes back: told after the time limit of the other calls, and it can be asked again', async () => {
  jest.useFakeTimers();
  try {
    global.fetch = jest.fn((_, { signal }) => new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
    }));
    const dialog = ask();
    await confirm(dialog);
    await act(async () => { await jest.advanceTimersByTimeAsync(10_000); });
    expect(mockToast.error).not.toHaveBeenCalled();
    await act(async () => { await jest.advanceTimersByTimeAsync(20_000); });
    expect(mockToast.error.mock.calls).toEqual([['No answer came. The old password may have stopped working already: make a new one again.']]);
    await confirm(dialog);
    expect(global.fetch).toHaveBeenCalledTimes(2);
  } finally { jest.useRealTimers(); }
});

it('who may, and for whom', () => {
  const may = (role, target) => mayGiveNewPassword({ id: 'me', role }, { id: 'x', ...target });
  const table = ['client', 'user', 'psychologist'].map((type) => ['superadmin', 'admin', 'hr', 'operations', 'finance', 'marketing', 'staff', 'psychologist', 'client'].filter((r) => may(r, { type })));
  expect(table).toEqual([['superadmin', 'admin'], ['superadmin', 'admin', 'hr'], ['superadmin', 'admin', 'hr']]);
  expect(may('admin', { type: 'user', role: 'superadmin' })).toBe(false);
  expect(may('superadmin', { type: 'user', role: 'superadmin' })).toBe(true);
  // An admin's login: Admin only, so HR is not offered what koott-b refuses.
  expect(['superadmin', 'admin', 'hr'].filter((r) => may(r, { type: 'user', role: 'admin' }))).toEqual(['superadmin', 'admin']);
  expect(['operations', 'hr', 'marketing', 'finance', 'staff'].filter((role) => !may('hr', { type: 'user', role }))).toEqual([]);
  expect(may('admin', { type: 'user', id: 'me' })).toBe(false);
  expect(mayGiveNewPassword(null, { type: 'user', id: 'x' })).toBe(false);
  render(<Page me={{ id: 'o1', role: 'operations' }} target={CLIENT} />);
  expect(screen.getByText('not offered')).toBeInTheDocument();
});
