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
