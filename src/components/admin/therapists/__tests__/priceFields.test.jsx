/** @jest-environment jsdom */
// Edit profile's price of a session and the plans (story 5.3): who has the fields, what is sent (only
// what was changed), what is refused, and that a refused save adds no new plan a second time.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { apiErrorFrom } from '../../../../lib/api/errors';

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
globalThis.CSS ??= { escape: (s) => String(s) };

let mockMe;
const mockApi = { getPsychologists: jest.fn(), getPsychologistPackages: jest.fn(), updatePsychologist: jest.fn(), createPsychologist: jest.fn() };
jest.mock('../../../../contexts/AuthContext.js', () => ({ useOptionalAuth: () => ({ user: mockMe }) }));
jest.mock('../../../../lib/api/staff', () => ({ adminApi: new Proxy({}, { get: (_t, k) => (...a) => mockApi[k](...a) }) }));

import { AddTherapistForm, TherapistProfileForm } from '../TherapistForms';
import { clearTherapistCaches } from '../therapistsData';

const row = (over) => ({
  id: 'p1', name: 'Asha Sample', linked: true, role: 'therapist',
  summary: { name: 'Asha Sample', psychologist: { id: 'p1', email: 'asha@example.test', firstName: 'Asha', lastName: 'Sample', phone: '1', designation: 'Psychologist' } }, ...over,
});
const PLANS = [
  { id: 'k1', package_type: 'individual', session_count: 1, price: '1500.00', name: 'Single Session' },
  { id: 'k3', package_type: 'package_3', session_count: 3, price: 4200, name: '3 sessions', validity_days: 90 },
  { id: 'kc', package_type: 'couple_package_3', session_count: 3, price: 7000, name: 'Three together' },
  { id: 'k0', package_type: 'package_9', session_count: 9, price: 0, name: 'Nine' },
  { id: 'kp', package_type: 'psychiatry_15_package_3', session_count: 3, price: 900, name: 'Psychiatry 3' },
  { id: 'kd', package_type: 'package_6', session_count: 6, price: 10, name: 'In dollars', currency: 'USD' },
  { id: 'kx', package_type: 'package_4', session_count: 4, price: 5000, name: 'Switched off', is_active: false },
];
const stored = (price) => mockApi.getPsychologists.mockResolvedValue({ success: true, data: [{ id: 'p1', voice_intro_url: null, ...(price !== undefined && { individual_session_price: price }) }] });
const plans = (list) => mockApi.getPsychologistPackages.mockResolvedValue({ success: true, data: { packages: list } });

async function open(role = 'admin', over = {}, onSaved = jest.fn()) {
  mockMe = { id: 'me', role };
  render(<TherapistProfileForm isOpen onClose={() => {}} row={row(over)} onSaved={onSaved} />);
  const dialog = within(await screen.findByRole('dialog', { name: 'Edit profile' }));
  await dialog.findByText('Concern lines');
  const box = (name) => dialog.getByRole('textbox', { name });
  return { dialog, box, type: (name, value) => fireEvent.change(box(name), { target: { value } }), save: () => fireEvent.click(dialog.getByRole('button', { name: 'Update profile' })) };
}
const sent = (n = 0) => mockApi.updatePsychologist.mock.calls[n][1];
const saves = (n) => waitFor(() => expect(mockApi.updatePsychologist).toHaveBeenCalledTimes(n));
const NOTICE = 'Admin has to approve a price, a new plan or a removal first. Until then nothing changes for clients.';
const NOT_A_PRICE = 'The price must be in whole rupees, such as 1500.';

beforeEach(() => {
  clearTherapistCaches();
  Object.values(mockApi).forEach((fn) => fn.mockReset());
  stored('1500.00');
  plans(PLANS);
  mockApi.updatePsychologist.mockResolvedValue({ success: true, data: {} });
});

test('Admin: the price and every plan that is on; ₹0 is an empty field; psychiatry and other currencies only their validity', async () => {
  const { dialog, box } = await open();
  expect(box('Price for a session (₹)')).toHaveValue('1500');
  expect(dialog.getAllByRole('textbox', { name: /^Price \(₹\)/ }).map((f) => f.value)).toEqual(['1500', '4200', '7000', '']);
  expect(dialog.getAllByRole('textbox', { name: /^Sessions/ }).map((f) => f.value)).toEqual(['1', '3', '3', '9']);
  expect(dialog.getByText('Three together · Couple')).toBeInTheDocument();
  expect(box(/^Validity \(days\)\s*, Psychiatry 3$/)).toBeInTheDocument();
  expect(box(/^Validity \(days\)\s*, In dollars$/)).toBeInTheDocument();
  expect(dialog.queryByText('Switched off')).toBeNull();
  expect(dialog.queryByText(NOTICE)).toBeNull();
  expect(dialog.queryByText('Package validity')).toBeNull();
});

test('HR reads before saving that Admin approves it', async () => {
  const { dialog } = await open('hr');
  expect(dialog.getByText(NOTICE)).toBeInTheDocument();
});

test.each([['operations', {}], ['finance', {}], [null, {}], ['admin', { role: 'psychiatrist' }]])('no price fields: %s %j; the validity stays as it was', async (role, over) => {
  const { dialog } = await open(role, over);
  expect(dialog.queryByText('Price and plans')).toBeNull();
  expect(dialog.queryByRole('textbox', { name: /Price/ })).toBeNull();
  expect(dialog.getByText('Package validity')).toBeInTheDocument();
});

test('a new phone number sends no price and no plan', async () => {
  const { type, save } = await open('hr');
  type('Phone', '2');
  save();
  await saves(1);
  expect(sent()).toEqual({ phone: '2' });
});

test('only what was changed goes, for each plan too', async () => {
  const { type, save } = await open();
  type('Price for a session (₹)', ' 1800 ');
  type(/^Price \(₹\)\s*, 3 sessions$/, '4500');
  type(/^Validity \(days\)\s*, 3 sessions$/, '60');
  type(/^Sessions\s*, Three together$/, '4');
  type(/^Validity \(days\)\s*, Psychiatry 3$/, '30');
  save();
  await saves(1);
  expect(sent()).toEqual({ price: 1800, packages: [{ id: 'k3', price: 4500, validity_days: 60 }, { id: 'kc', sessions: 4 }, { id: 'kp', validity_days: 30 }] });
});

test('an emptied price, ₹0, paise, words or too much is refused before anything is sent', async () => {
  const { dialog, type, save } = await open();
  for (const bad of ['', '0', '00', '1500.50', '-5', '1,500', 'abc']) {
    type('Price for a session (₹)', bad);
    save();
    expect(await dialog.findByText(NOT_A_PRICE)).toBeInTheDocument();
  }
  type('Price for a session (₹)', '100000000');
  save();
  expect(await dialog.findByText('This price is too high. The highest is ₹9,99,99,999.')).toBeInTheDocument();
  type('Price for a session (₹)', '1500');
  type(/^Price \(₹\)\s*, 3 sessions$/, '');
  type(/^Sessions\s*, 3 sessions$/, '0');
  save();
  expect(await dialog.findByText(NOT_A_PRICE)).toBeInTheDocument();
  expect(dialog.getByText('Enter a whole number, 1 or more.')).toBeInTheDocument();
  expect(mockApi.updatePsychologist).not.toHaveBeenCalled();
});

test('no price stored, or one with paise: it may stay, and is not sent', async () => {
  stored(0);
  plans([{ ...PLANS[1], price: '4200.50' }]);
  const { box, type, save } = await open();
  expect(box('Price for a session (₹)')).toHaveValue('');
  expect(box(/^Price \(₹\)\s*, 3 sessions$/)).toHaveValue('4200.5');
  type('Phone', '2');
  save();
  await saves(1);
  expect(sent()).toEqual({ phone: '2' });
});

test('the price or the plans did not load: said, and nothing of them is sent', async () => {
  stored(undefined);
  mockApi.getPsychologistPackages.mockRejectedValue(new Error('down'));
  const { dialog, type, save } = await open();
  expect(dialog.getByText(/Couldn’t load the price\./)).toBeInTheDocument();
  expect(dialog.getByText(/Couldn’t load the packages\./)).toBeInTheDocument();
  expect(dialog.queryByRole('button', { name: 'Add plan' })).toBeNull();
  type('Phone', '2');
  save();
  await saves(1);
  expect(sent()).toEqual({ phone: '2' });
});

const addPlan = ({ dialog }, { name = 'Six together', kind = 'Couple', price = '9000', sessions = '6', validity } = {}) => {
  fireEvent.click(dialog.getByRole('button', { name: 'Add plan' }));
  const fill = (label, value) => fireEvent.change(dialog.getAllByRole('textbox', { name: label }).at(-1), { target: { value } });
  fill('Name', name);
  fireEvent.click(dialog.getByRole('radio', { name: kind }));
  fill('Price (₹)', price);
  fill('Sessions', sessions);
  if (validity) fill('Validity (days)', validity);
};

test('a new plan goes with its kind; an unfinished one is refused, and can be taken out', async () => {
  const form = await open('hr');
  fireEvent.click(form.dialog.getByRole('button', { name: 'Add plan' }));
  form.save();
  for (const said of ['Enter a name.', 'Choose one.', NOT_A_PRICE, 'Enter a whole number, 1 or more.']) expect(await form.dialog.findByText(said)).toBeInTheDocument();
  fireEvent.click(form.dialog.getByRole('button', { name: 'Remove plan' }));
  addPlan(form, { validity: '90' });
  form.save();
  await saves(1);
  expect(sent()).toEqual({ packages: [{ name: 'Six together', package_type: 'couple', price: 9000, sessions: 6, validity_days: 90 }] });
});

describe('a stored plan is deleted with the save', () => {
  const QUESTION = 'Remove this plan? Clients can no longer buy it. What they bought stays.';
  const press = (form, name) => fireEvent.click(form.dialog.getByRole('button', { name }));
  const remove = (form, plan) => { press(form, `Remove plan, ${plan}`); press(form, 'Remove'); };

  test('asked first; Keep and Undo leave it; nothing is sent for it', async () => {
    const form = await open();
    form.type(/^Price \(₹\)\s*, 3 sessions$/, '4500');
    press(form, 'Remove plan, 3 sessions');
    expect(form.dialog.getByText(QUESTION)).toBeInTheDocument();
    press(form, 'Keep');
    expect(form.dialog.queryByText(QUESTION)).toBeNull();
    expect(form.dialog.getByRole('button', { name: 'Remove plan, 3 sessions' })).toHaveFocus();
    remove(form, '3 sessions');
    expect(form.dialog.getByText('Will be removed when you save.')).toBeInTheDocument();
    expect(form.dialog.queryByRole('textbox', { name: /, 3 sessions$/ })).toBeNull();
    expect(form.dialog.getByRole('button', { name: 'Undo, 3 sessions' })).toHaveFocus();
    press(form, 'Undo, 3 sessions');
    expect(form.dialog.getByRole('button', { name: 'Remove plan, 3 sessions' })).toHaveFocus();
    expect(form.box(/^Price \(₹\)\s*, 3 sessions$/)).toHaveValue('4500');
    form.save();
    await saves(1);
    expect(sent()).toEqual({ packages: [{ id: 'k3', price: 4500 }] });
  });

  test('a question that is only open deletes nothing', async () => {
    const form = await open();
    press(form, 'Remove plan, 3 sessions');
    form.type('Phone', '2');
    form.save();
    await saves(1);
    expect(sent()).toEqual({ phone: '2' });
  });

  test.each(['admin', 'hr'])('%s: only the id goes, without what was typed for it, and never deletePackages', async (role) => {
    const form = await open(role);
    form.type(/^Price \(₹\)\s*, 3 sessions$/, 'abc');
    form.type(/^Validity \(days\)\s*, 3 sessions$/, '9999');
    form.type(/^Price \(₹\)\s*, Three together$/, '7500');
    remove(form, '3 sessions');
    remove(form, 'Nine');
    form.save();
    await saves(1);
    expect(sent()).toEqual({ packages: [{ id: 'kc', price: 7500 }], deletePlanIds: ['k3', 'k0'] });
  });

  test('HR reads that it is a suggestion, at the question and after it', async () => {
    const form = await open('hr');
    press(form, 'Remove plan, 3 sessions');
    expect(form.dialog.getByText('Suggest removing this plan? If Admin approves, clients can no longer buy it. What they bought stays.')).toBeInTheDocument();
    press(form, 'Remove');
    expect(form.dialog.getByText('Admin will be asked when you save.')).toBeInTheDocument();
    expect(form.dialog.queryByText('Will be removed when you save.')).toBeNull();
  });

  test('the only thing in a save', async () => {
    const form = await open();
    remove(form, 'Single Session');
    form.save();
    await saves(1);
    expect(sent()).toEqual({ deletePlanIds: ['k1'] });
  });

  test('psychiatry and other currencies have no such button', async () => {
    const { dialog } = await open();
    expect(dialog.getAllByRole('button', { name: /^Remove plan/ }).map((b) => b.getAttribute('aria-label'))).toEqual(['Single Session', '3 sessions', 'Three together · Couple', 'Nine'].map((n) => `Remove plan, ${n}`));
  });

  test('refused: the plans are loaded again, and the next save deletes nothing by itself', async () => {
    mockApi.updatePsychologist.mockRejectedValueOnce(apiErrorFrom(400, { success: false, message: 'One of these plans belongs to another therapist. Nothing was saved. Please reload the page.' }, null, 'x'));
    const form = await open();
    remove(form, '3 sessions');
    form.save();
    expect(await form.dialog.findByText('The prices were loaded again. Please check them.')).toBeInTheDocument();
    expect(form.box(/^Price \(₹\)\s*, 3 sessions$/)).toHaveValue('4200');
    form.type('Phone', '2');
    form.save();
    await saves(2);
    expect(sent(1)).toEqual({ phone: '2' });
  });
});

describe('Add therapist: the price and the plans can go along', () => {
  async function add(role = 'admin') {
    mockMe = { id: 'me', role };
    mockApi.createPsychologist.mockResolvedValue({ success: true, data: {} });
    render(<AddTherapistForm isOpen onClose={() => {}} onSaved={() => {}} />);
    const dialog = within(await screen.findByRole('dialog', { name: 'Add therapist' }));
    const type = (name, value) => fireEvent.change(dialog.getByRole('textbox', { name }), { target: { value } });
    for (const [name, value] of [[/First name/, 'Meera'], [/Last name/, 'Nair'], [/^Phone/, '9000000009'], [/^Email/, 'meera@example.test']]) type(name, value);
    return { dialog, type, save: () => fireEvent.click(dialog.getByRole('button', { name: 'Add therapist' })) };
  }
  const posted = async () => {
    await waitFor(() => expect(mockApi.createPsychologist).toHaveBeenCalledTimes(1));
    return mockApi.createPsychologist.mock.calls[0][0];
  };

  test('left empty: neither is sent', async () => {
    const form = await add();
    form.save();
    const body = await posted();
    expect(body).toMatchObject({ first_name: 'Meera' });
    expect(body).not.toHaveProperty('price');
    expect(body).not.toHaveProperty('packages');
    expect(body).not.toHaveProperty('deletePlanIds');
  });

  test.each(['admin', 'superadmin', 'hr'])('%s: both go in the words of an edit', async (role) => {
    const form = await add(role);
    expect(Boolean(form.dialog.queryByText('Admin has to approve a price or a new plan first. Until then nothing changes for clients.'))).toBe(role === 'hr');
    form.type('Price for a session (₹)', '1800');
    addPlan(form, { validity: '90' });
    form.save();
    expect(await posted()).toMatchObject({ price: 1800, packages: [{ name: 'Six together', package_type: 'couple', price: 9000, sessions: 6, validity_days: 90 }] });
  });

  test('a wrong price and an unfinished plan are refused; nothing is sent', async () => {
    const form = await add();
    form.type('Price for a session (₹)', '0');
    fireEvent.click(form.dialog.getByRole('button', { name: 'Add plan' }));
    form.save();
    expect(await form.dialog.findByText('Enter a name.')).toBeInTheDocument();
    expect(form.dialog.getAllByText(NOT_A_PRICE)).toHaveLength(2);
    expect(mockApi.createPsychologist).not.toHaveBeenCalled();
  });

  test.each(['Consultant Psychiatrist', 'Psychiatry Resident'])('%s has other prices: what was typed before is neither checked nor sent', async (title) => {
    const form = await add();
    form.type('Price for a session (₹)', 'abc');
    form.type(/^Designation/, title);
    expect(form.dialog.queryByText('Price and plans')).toBeNull();
    form.save();
    expect(await posted()).not.toHaveProperty('price');
  });

  test.each(['operations', 'finance'])('%s has no price fields', async (role) => {
    const form = await add(role);
    expect(form.dialog.queryByText('Price and plans')).toBeNull();
  });
});

describe('after a refused save the prices start again from what is stored', () => {
  const refused = (message = 'That email already has a Koott login. One email, one role. Saved before that: the plans.') => mockApi.updatePsychologist.mockRejectedValueOnce(apiErrorFrom(400, { success: false, message }, null, 'x'));
  const NEW = { id: 'k7', package_type: 'couple_package_6', session_count: 6, price: '9000.00', name: 'Six together' };
  const AGAIN = 'The prices were loaded again. Please check them.';
  const HR_AGAIN = `${AGAIN} What you sent before may already wait for Admin: see Price suggestions.`;
  const change = (form) => {
    form.type('Price for a session (₹)', '1800');
    form.type(/^Price \(₹\)\s*, 3 sessions$/, '4500');
    addPlan(form);
    form.type('Phone', '2');
  };

  test('all was stored: the fields show it, and the next save sends no price and no plan again', async () => {
    refused();
    const form = await open();
    change(form);
    stored(1800);
    plans([...PLANS.map((p) => (p.id === 'k3' ? { ...p, price: 4500 } : p)), NEW]);
    form.save();
    expect(await form.dialog.findByText(AGAIN)).toBeInTheDocument();
    expect(form.dialog.getByText(/Saved before that/)).toBeInTheDocument();
    expect(form.box('Price for a session (₹)')).toHaveValue('1800');
    expect(form.box(/^Price \(₹\)\s*, Six together$/)).toHaveValue('9000');
    expect(form.dialog.queryByRole('button', { name: 'Remove plan' })).toBeNull();
    form.type(/^Price \(₹\)\s*, Six together$/, '9500');
    form.save();
    await saves(2);
    expect(sent(1)).toEqual({ phone: '2', packages: [{ id: 'k7', price: 9500 }] });
  });

  test.each([['admin', AGAIN], ['hr', HR_AGAIN]])('%s: a colleague changed the prices: theirs are shown and stay', async (role, words) => {
    refused('Someone else changed this price just now. Nothing was saved. Please reload the page.');
    const form = await open(role);
    change(form);
    stored(2000);
    plans(PLANS.map((p) => (p.id === 'k3' ? { ...p, price: 5000 } : p)));
    form.save();
    expect(await form.dialog.findByText(words)).toBeInTheDocument();
    expect(form.box('Price for a session (₹)')).toHaveValue('2000');
    expect(form.box(/^Price \(₹\)\s*, 3 sessions$/)).toHaveValue('5000');
    form.save();
    await saves(2);
    expect(sent(1)).toEqual({ phone: '2' });
  });

  test('no answer, and it is stored only later: the next save still sends nothing of it', async () => {
    refused('The server did not answer.');
    const form = await open();
    change(form);
    form.save();
    expect(await form.dialog.findByText(AGAIN)).toBeInTheDocument();
    expect(form.box('Price for a session (₹)')).toHaveValue('1500');
    stored(1800);
    plans([...PLANS, NEW]);
    form.save();
    await saves(2);
    expect(sent(1)).toEqual({ phone: '2' });
  });

  test('they can’t be read again: said, no fields, and the rest can be saved', async () => {
    refused();
    const form = await open();
    change(form);
    mockApi.getPsychologistPackages.mockRejectedValue(new Error('down'));
    mockApi.getPsychologists.mockRejectedValue(new Error('down'));
    form.save();
    expect(await form.dialog.findByText(/Couldn’t load the price\./)).toBeInTheDocument();
    expect(form.dialog.getByText(/Couldn’t load the packages\./)).toBeInTheDocument();
    expect(form.dialog.queryByRole('textbox', { name: /Price/ })).toBeNull();
    form.save();
    await saves(2);
    expect(sent(1)).toEqual({ phone: '2' });
  });

  test('a refused save without a price leaves what is typed, and says nothing of prices', async () => {
    refused('That email already has a Koott login. One email, one role.');
    const form = await open('hr');
    form.type('Phone', '2');
    form.save();
    await form.dialog.findByText(/already has a Koott login/);
    expect(form.dialog.queryByText(/The prices were loaded again/)).toBeNull();
    form.type('Price for a session (₹)', '1800');
    form.save();
    await saves(2);
    expect(sent(1)).toEqual({ phone: '2', price: 1800 });
  });
});
