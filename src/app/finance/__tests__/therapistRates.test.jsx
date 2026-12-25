/** @jest-environment jsdom */
// A therapist's rates on Therapist Earnings (story 5.3): an emptied field takes its rate away, only that
// one, and koott-b's own answer is shown when the rates were not saved.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

const mockApi = { getCommissions: jest.fn(), updateCommissionRate: jest.fn() };
jest.mock('../../../lib/api/staff', () => ({ financeApi: { getCommissions: (...a) => mockApi.getCommissions(...a), updateCommissionRate: (...a) => mockApi.updateCommissionRate(...a) } }));
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('../../../components/admin/kit/RangePresetPicker', () => ({ __esModule: true, default: () => null }));

const THERAPIST = {
  psychologist_id: 'p1', first_name: 'Nila', last_name: 'Sample', psychologist: { first_name: 'Nila', last_name: 'Sample' }, individual_session_price: 1500,
  commission_amounts: { package_3: 600 }, doctor_commission_first_session: 900, doctor_commission_followup: 950, doctor_commission_couple: 1200,
  doctor_commission_first_session_package: null, doctor_commission_followup_package: 2700,
  // package_4 is on the sheet, but the form has no field for it.
  doctor_commission_packages: { couple_session: 1200, cpl_session: 1100, couple_followup: 1250, package_3_first_session: 2600, package_3_followup: 2800, package_4_followup: 3500 },
  package_commissions: [],
};

beforeEach(() => {
  jest.clearAllMocks();
  global.CSS = global.CSS || { escape: (s) => s };
  global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  jest.spyOn(console, 'error').mockImplementation(() => {});
  window.alert = jest.fn();
  mockApi.getCommissions.mockResolvedValue({ success: true, data: { commissions: [JSON.parse(JSON.stringify(THERAPIST))] } });
  mockApi.updateCommissionRate.mockResolvedValue({ success: true });
});

const field = (name) => document.getElementById(`dc-p1-${name}`);
const type = (name, value) => fireEvent.change(field(name), { target: { value } });
const open = async () => {
  const Page = require('../doctors/page').default;
  render(<Page />);
  const menu = await screen.findByRole('button', { name: /actions/i });
  fireEvent.keyDown(menu, { key: 'Enter' });
  fireEvent.click(await screen.findByRole('menuitem', { name: /edit/i }));
  await waitFor(() => expect(field('ind-first')).toBeTruthy());
};
const save = () => act(async () => { fireEvent.click(screen.getByRole('button', { name: /^save/i })); });
const sent = () => mockApi.updateCommissionRate.mock.calls[0][1];

test('nothing emptied: every rate goes out as it is, and no null', async () => {
  await open();
  await save();
  expect(sent()).toEqual({
    commission_amounts: { package_3: 600 }, doctor_commission_first_session: 900, doctor_commission_followup: 950, doctor_commission_followup_package: 2700,
    doctor_commission_packages: THERAPIST.doctor_commission_packages,
  });
}, 20000); // the first one here loads the page

test('an emptied rate is taken away, the others stay, and a field that never had one is not mentioned', async () => {
  await open();
  type('ind-follow', '');
  type('pkg-follow-fb', '');
  type('couple', '');
  type('package_3_followup', '');
  await save();
  expect(sent()).toEqual({
    commission_amounts: { package_3: 600 }, doctor_commission_first_session: 900, doctor_commission_followup: null, doctor_commission_followup_package: null,
    doctor_commission_packages: { couple_followup: 1250, package_3_first_session: 2600, package_4_followup: 3500 },
  });
});

test('"leave blank to use same as couple session": only the follow-up goes', async () => {
  await open();
  type('couple-followup', '');
  await save();
  const { couple_followup, ...rest } = THERAPIST.doctor_commission_packages;
  expect(couple_followup).toBe(1250);
  expect(sent().doctor_commission_packages).toEqual(rest);
});

test('a couple follow-up rate that was never entered is shown empty and saved as none, also when the couple rate changes', async () => {
  const { couple_followup, ...none } = THERAPIST.doctor_commission_packages;
  mockApi.getCommissions.mockResolvedValue({ success: true, data: { commissions: [{ ...THERAPIST, doctor_commission_packages: none }] } });
  await open();
  expect([couple_followup, field('couple').value, field('couple-followup').value]).toEqual([1250, '1200', '']);
  screen.getByText('Leave blank to use same as couple session');
  type('couple', '1400');
  await save();
  expect(sent().doctor_commission_packages).toEqual({ ...none, couple_session: 1400 });
});

describe('with a couple plan of one session, whose own follow-up key is the couple field\'s key too', () => {
  const { couple_followup, ...none } = THERAPIST.doctor_commission_packages;
  // koott-b answers with the rate that applies: 1200 comes from the couple session.
  const plan = { type: 'couple', name: 'Couple session', session_count: 1, commission_amount: 500, doctor_commission_first_session: 1200, doctor_commission_followup: 1200 };
  const opened = (packages) => {
    mockApi.getCommissions.mockResolvedValue({ success: true, data: { commissions: [{ ...THERAPIST, doctor_commission_packages: packages, package_commissions: [plan] }] } });
    return open();
  };

  test.each(['1300', '1200', '0'])('a couple follow-up rate typed for the first time (%s) is saved', async (rate) => {
    await opened(none);
    expect(field('couple-followup').value).toBe('');
    type('couple-followup', rate);
    await save();
    expect(sent().doctor_commission_packages).toEqual({ ...none, couple_followup: Number(rate) });
  });

  test('not typed: the rate that only comes from the couple session is not saved', async () => {
    await opened(none);
    type('couple', '1400');
    await save();
    expect(sent().doctor_commission_packages).toEqual({ ...none, couple_session: 1400 });
  });

  test('one that is there and not touched stays', async () => {
    await opened({ ...none, couple_followup });
    await save();
    expect(sent().doctor_commission_packages).toEqual({ ...none, couple_followup });
  });

  test.each([['1350', { ...none, couple_followup: 1350 }], ['', none]])('one that is there, now "%s"', async (rate, packages) => {
    await opened({ ...none, couple_followup });
    type('couple-followup', rate);
    await save();
    expect(sent().doctor_commission_packages).toEqual(packages);
  });
});

test('a couple follow-up rate of 0 stays 0 and is not taken for none', async () => {
  mockApi.getCommissions.mockResolvedValue({ success: true, data: { commissions: [{ ...THERAPIST, doctor_commission_packages: { couple_session: 1200, couple_followup: 0 } }] } });
  await open();
  expect(field('couple-followup').value).toBe('0');
  await save();
  expect(sent().doctor_commission_packages).toEqual({ couple_session: 1200, couple_followup: 0 });
});

test('a rate of 0 is a rate', async () => {
  await open();
  type('ind-first', '0');
  await save();
  expect(sent().doctor_commission_first_session).toBe(0);
});

test('a rate that only comes from another one is not saved as typed when nobody touched it', async () => {
  const comesFrom = {
    ...THERAPIST, doctor_commission_followup: 900, doctor_commission_followup_package: null, rates_on_sheet: ['doctor_commission_first_session'],
    doctor_commission_packages: { couple_session: 1200, package_3_first_session: 2600 },
    package_commissions: [{ type: 'package_3', session_count: 3, commission_amount: 600, doctor_commission_first_session: 2600, doctor_commission_followup: 2600 }],
  };
  mockApi.getCommissions.mockResolvedValue({ success: true, data: { commissions: [comesFrom] } });
  await open();
  expect([field('ind-follow').value, field('package_3_followup').value]).toEqual(['900', '2600']); // the rate that applies
  type('ind-first', '850');
  await save();
  expect(sent()).toEqual({
    commission_amounts: { package_3: 600 }, doctor_commission_first_session: 850, doctor_commission_followup: null,
    doctor_commission_packages: { couple_session: 1200, package_3_first_session: 2600 },
  });
});

test('without rates_on_sheet nobody knows: the first and the follow-up rate go out as they are', async () => {
  mockApi.getCommissions.mockResolvedValue({ success: true, data: { commissions: [{ ...THERAPIST, doctor_commission_followup: 900 }] } });
  await open();
  await save();
  expect(sent()).toMatchObject({ doctor_commission_first_session: 900, doctor_commission_followup: 900 });
});

test('something that is no number is not taken for an emptied field', async () => {
  await open();
  type('ind-first', '');
  Object.defineProperty(field('ind-first'), 'validity', { value: { badInput: true } });
  await save();
  expect(window.alert).toHaveBeenCalledWith('Please enter a valid commission amount (≥ 0)');
  expect(mockApi.updateCommissionRate).not.toHaveBeenCalled();
});

test('an amount below 0 for a package: said once, nothing is sent', async () => {
  await open();
  type('package_3_followup', '-5');
  await save();
  expect(window.alert.mock.calls).toEqual([['Please enter a valid Package of 3 Sessions follow-up commission (≥ 0)']]);
  expect(mockApi.updateCommissionRate).not.toHaveBeenCalled();
});

test.each([
  ['koott-b’s words, and the form stays open', Object.assign(new Error("We can't tell whether the rates were saved. Please load the page again and check them."), { status: 500, code: 'RATES_UNKNOWN' }), "We can't tell whether the rates were saved. Please load the page again and check them."],
  ['a fault of the page itself: the sentence from before', new TypeError('x is undefined'), 'Failed to update commission amounts. Please try again.'],
])('not saved: %s', async (_name, error, words) => {
  mockApi.updateCommissionRate.mockRejectedValue(error);
  await open();
  await save();
  expect(window.alert.mock.calls).toEqual([[words]]);
  expect(field('ind-first')).toBeTruthy();
});

describe('Koott\'s own amounts', () => {
  const plans = [{ type: 'couple', session_count: 1, commission_amount: 700, doctor_commission_first_session: 1200, doctor_commission_followup: 1200 }, { type: 'package_6', session_count: 6, commission_amount: 700 }];
  const opened = (commission_amounts) => {
    mockApi.getCommissions.mockResolvedValue({ success: true, data: { commissions: [{ ...THERAPIST, commission_amounts, package_commissions: plans }] } });
    return open();
  };

  test('those without a field stay, and one that only shows the general amount is not saved as typed', async () => {
    await opened({ individual: 400, package: 700, package_4: 800, package_5: -50, package_3: 0, couple_package_3: null });
    expect(field('package_6-company').value).toBe('700');
    type('couple-followup', '1300');
    await save();
    expect(sent().commission_amounts).toEqual({ individual: 400, package: 700, package_4: 800, package_3: 0 });
  });

  test('a typed one is saved, an emptied one goes, the others stay', async () => {
    await opened({ individual: 400, package: 700, package_3: 600 });
    type('package_6-company', '650');
    type('package_3-company', '');
    await save();
    expect(sent().commission_amounts).toEqual({ individual: 400, package: 700, package_6: 650 });
  });
});

test('a rate stored as null is not saved as a typed one', async () => {
  const plan = { type: 'couple', session_count: 1, commission_amount: 0, doctor_commission_first_session: 1200, doctor_commission_followup: 1200 };
  mockApi.getCommissions.mockResolvedValue({ success: true, data: { commissions: [{ ...THERAPIST, doctor_commission_packages: { couple_session: 1200, couple_followup: null }, package_commissions: [plan] }] } });
  await open();
  await save();
  expect(sent().doctor_commission_packages).toEqual({ couple_session: 1200 });
});

test('while rates are saved and the list is read again, no form opens with the old rates', async () => {
  const later = () => { let done; const promise = new Promise((resolve) => { done = resolve; }); return { promise, done }; };
  const [saving, reading] = [later(), later()];
  const second = { ...THERAPIST, psychologist_id: 'p2', first_name: 'Ravi', psychologist: { first_name: 'Ravi', last_name: 'Sample' } };
  const list = (first) => ({ success: true, data: { commissions: [first, second] } });
  mockApi.getCommissions.mockResolvedValueOnce(list(THERAPIST)).mockReturnValueOnce(reading.promise);
  mockApi.updateCommissionRate.mockReturnValueOnce(saving.promise);
  const editItem = async (at) => {
    fireEvent.keyDown((await screen.findAllByRole('button', { name: /actions/i }))[at], { key: 'Enter' });
    return screen.findByRole('menuitem', { name: /edit/i });
  };
  const Page = require('../doctors/page').default;
  render(<Page />);
  fireEvent.click(await editItem(0));
  await waitFor(() => expect(field('ind-first')).toBeTruthy());
  type('ind-first', '990');
  await save();
  expect(screen.getByRole('button', { name: /^save/i }).disabled).toBe(true);
  const other = await editItem(0); // the first one is open, so this is the second therapist
  expect(other.getAttribute('aria-disabled')).toBe('true');
  fireEvent.click(other);
  expect(document.getElementById('dc-p2-ind-first')).toBeNull();
  await act(async () => { saving.done({ success: true }); });
  expect(field('ind-first')).toBeNull();
  expect(other.getAttribute('aria-disabled')).toBe('true'); // saved, but the list is still the old one
  await act(async () => { reading.done(list({ ...THERAPIST, doctor_commission_first_session: 990 })); });
  expect(other.getAttribute('aria-disabled')).toBeNull();
  fireEvent.keyDown(other, { key: 'Escape' });
  fireEvent.click(await editItem(0));
  await waitFor(() => expect(field('ind-first').value).toBe('990'));
});

test('after a save the list is read anew, not shared with a read that began before it', async () => {
  await open();
  await save();
  expect(mockApi.getCommissions.mock.calls.map(([, options]) => options)).toEqual([{ fresh: false }, { fresh: true }]);
});

test.each([
  ['no answer came', { status: 0, code: 'timeout' }, 2],
  ['koott-b cannot tell', { status: 500, code: 'RATES_UNKNOWN' }, 2],
  ['a server in between', { status: 502 }, 2],
  ['refused', { status: 400 }, 1],
])('a save that failed (%s), then Cancel: the list is read again when the rates may be saved', async (_what, answer, reads) => {
  await open();
  mockApi.updateCommissionRate.mockRejectedValueOnce(Object.assign(new Error('Not saved'), answer));
  type('couple-followup', '1300');
  await save();
  expect(field('couple-followup').value).toBe('1300'); // what was typed is still there
  expect(mockApi.getCommissions).toHaveBeenCalledTimes(1);
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Cancel' })); });
  expect(mockApi.getCommissions).toHaveBeenCalledTimes(reads);
});

test('Cancel before the answer is lost: the list is read again when it is', async () => {
  let lose;
  mockApi.updateCommissionRate.mockReturnValueOnce(new Promise((_resolve, reject) => { lose = reject; }));
  await open();
  type('couple-followup', '1300');
  await save();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Cancel' })); });
  expect(mockApi.getCommissions).toHaveBeenCalledTimes(1);
  await act(async () => { lose(Object.assign(new Error('timeout'), { status: 0, code: 'timeout' })); });
  expect(mockApi.getCommissions.mock.calls.map(([, options]) => options)).toEqual([{ fresh: false }, { fresh: true }]);
});

test('after a lost answer another therapist is opened: the list is read again, once', async () => {
  const second = { ...THERAPIST, psychologist_id: 'p2', first_name: 'Ravi', psychologist: { first_name: 'Ravi', last_name: 'Sample' } };
  mockApi.getCommissions.mockResolvedValue({ success: true, data: { commissions: [THERAPIST, second] } });
  mockApi.updateCommissionRate.mockRejectedValueOnce(Object.assign(new Error('timeout'), { status: 0 }));
  const edit = async () => {
    fireEvent.keyDown((await screen.findAllByRole('button', { name: /actions/i }))[0], { key: 'Enter' });
    await act(async () => { fireEvent.click(await screen.findByRole('menuitem', { name: /edit/i })); });
  };
  const Page = require('../doctors/page').default;
  render(<Page />);
  await edit();
  await save();
  await edit(); // the first one is open, so this is the second therapist
  expect(document.getElementById('dc-p2-ind-first').value).toBe('900');
  expect(mockApi.getCommissions).toHaveBeenCalledTimes(2);
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Cancel' })); });
  expect(mockApi.getCommissions).toHaveBeenCalledTimes(2);
});
