/** @jest-environment jsdom */
// Story 5.10: koott-b refuses a password or an email for somebody with a higher role.
// Every form that saves one shows koott-b's words, stays open with what was typed, and
// signs nobody out. The real forms and API client over a made-up fetch.
import { act, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
globalThis.CSS ??= { escape: (s) => String(s) };

import ClientForm from '../clients/ClientForm';
import { OnboardPersonForm } from '../people/PeopleForms';
import { AddTherapistForm, TherapistProfileForm } from '../therapists/TherapistForms';
import UserModal from '@/components/finance/UserModal';
import { adminApi } from '@/lib/api/staff';

const WORDS = 'This person has a login with a higher role than you may change.';
const EMAIL = 'new.address@example.test';
const PASSWORD = 'Made-up-Pa55!';
const ANSWERS = [
  ['HIGHER_ROLE', { success: false, message: WORDS, code: 'HIGHER_ROLE' }],
  ['the old SUPERADMIN_ONLY', { success: false, message: WORDS, code: 'SUPERADMIN_ONLY' }],
  ['HIGHER_ROLE in `error`', { success: false, message: WORDS, error: 'HIGHER_ROLE', code: 'FORBIDDEN' }],
];

let refusal;
let saves;
let logs;
beforeEach(() => {
  saves = [];
  logs = [];
  for (const how of ['log', 'info', 'warn', 'error', 'debug']) jest.spyOn(console, how).mockImplementation((...a) => logs.push(a));
  localStorage.setItem('userData', '{"id":"a1","role":"admin"}');
  global.fetch = jest.fn(async (url, init = {}) => {
    const save = !['GET', undefined].includes(init.method);
    if (save) saves.push([init.method, String(url).replace(process.env.NEXT_PUBLIC_API_URL, ''), JSON.parse(init.body)]);
    const [status, body] = save ? [403, refusal] : [200, { success: true, data: [] }];
    const text = JSON.stringify(body);
    return { ok: status < 300, status, statusText: '', headers: { get: () => null }, json: async () => JSON.parse(text), text: async () => text };
  });
});
afterEach(() => { jest.restoreAllMocks(); delete global.fetch; localStorage.clear(); });

const CLIENT = { name: 'Asha Menon', email: 'asha@example.test', profile: { first_name: 'Asha', last_name: 'Menon' } };
const THERAPIST = {
  id: 'p1', name: 'Ravi Nair', email: 'ravi@example.test', linked: true,
  summary: { name: 'Ravi Nair', psychologist: { id: 'p1', email: 'ravi@example.test', firstName: 'Ravi', lastName: 'Nair', designation: 'Psychologist' } },
};
const still = { isOpen: true };
const FORMS = [
  ['edit a client', (p) => <ClientForm {...still} {...p} client={CLIENT} userId="u1" />, 'Save changes', 'PUT /admin/users/u1', true],
  ['a new client', (p) => <ClientForm {...still} {...p} />, 'Create client', 'POST /admin/users', true, { 'First name': 'Asha' }],
  ['edit a therapist', (p) => <TherapistProfileForm {...still} {...p} row={THERAPIST} />, 'Update profile', 'PUT /admin/psychologists/p1', true],
  ['link a therapist', (p) => <TherapistProfileForm {...still} {...p} row={{ ...THERAPIST, linked: false }} />, 'Link profile', 'POST /admin/psychologists', false],
  ['a new therapist', (p) => <AddTherapistForm {...still} {...p} />, 'Add therapist', 'POST /admin/psychologists', false, { 'First name': 'Ravi', 'Last name': 'Nair', Phone: '9800000000' }],
  ['a new team member', (p) => <OnboardPersonForm {...still} {...p} roles={[{ value: 'staff', label: 'Staff' }]} />, 'Create login', 'POST /people/onboard', false, { 'Full name': 'Anu Joseph' }],
  ['Finance, edit a user', ({ onClose, onSaved }) => (
    <UserModal {...still} onClose={onClose} mode="edit" user={{ id: 'u1', ...CLIENT }} onSave={async (v) => { await adminApi.updateUser('u1', v); onSaved(); }} />
  ), /save|update/i, 'PUT /admin/users/u1', true],
];
const box = (name) => document.querySelector(`input[type="${name}"]`);
const type = (el, value) => fireEvent.change(el, { target: { value } });

describe.each(ANSWERS)('%s', (_, body) => {
  it.each(FORMS)('%s: the words, the form as typed, still signed in', async (_name, form, button, address, hasPassword, also = {}) => {
    refusal = body;
    const onClose = jest.fn();
    const onSaved = jest.fn();
    await act(async () => { render(form({ onClose, onSaved })); });
    for (const [label, value] of Object.entries(also)) type(screen.getByRole('textbox', { name: new RegExp(`^${label}`) }), value);
    const reset = screen.queryByRole('switch', { name: 'Reset password' });
    if (reset) fireEvent.click(reset);
    type(box('email'), EMAIL);
    if (hasPassword) type(box('password'), PASSWORD);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: button })); });

    expect(saves.map(([method, path]) => `${method} ${path}`)).toEqual([address]);
    expect(saves[0][2]).toMatchObject({ email: EMAIL, ...(hasPassword ? { password: PASSWORD } : {}) });
    expect(screen.getByRole('alert')).toHaveTextContent(WORDS);
    expect(box('email')).toHaveValue(EMAIL);
    if (hasPassword) expect(box('password')).toHaveValue(PASSWORD);
    expect(onClose).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
    expect(localStorage.getItem('userData')).not.toBeNull();
    expect(localStorage.getItem('auth_error')).toBeNull();
    expect(JSON.stringify(logs)).not.toContain(PASSWORD);
  });
});
