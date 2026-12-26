/** @jest-environment jsdom */
// The couple's rate setting on Therapist Earnings (story 5.8): koott-b's answers word for word, never a
// guessed on or off, and calm while koott-b does not have the setting yet. Only fetch is a stand-in.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import CoupleRateSetting from '@/components/finance/CoupleRateSetting';

const DATA = { on: true, changed_at: null, changed_by: null, changes: [], old_system_until: null };
const SAVED = 'Saved. It counts for sessions booked from now on.';
const answer = (status, body) => ({
  ok: status < 400, status, headers: { get: (n) => (n.toLowerCase() === 'content-type' ? 'application/json' : null) },
  json: async () => body, text: async () => JSON.stringify(body),
});
const good = (data = {}, message) => answer(200, { success: true, data: { ...DATA, ...data }, ...(message ? { message } : {}) });
const bad = (status, code, message) => answer(status, { success: false, code, message });

let answers;
beforeEach(() => {
  answers = { GET: [], PUT: [] };
  jest.spyOn(console, 'error').mockImplementation(() => {});
  global.fetch = jest.fn(async (url, init = {}) => {
    const next = answers[init.method || 'GET'].shift();
    if (!next) throw new Error(`no answer left for ${init.method || 'GET'} ${url}`);
    if (next instanceof Error) throw next;
    return typeof next === 'function' ? next() : next;
  });
});
afterEach(() => jest.restoreAllMocks());

const calls = (method) => global.fetch.mock.calls.filter(([, init]) => (init?.method || 'GET') === method);
const theSwitch = () => screen.findByRole('switch', { name: "Couple's rate for couple sessions booked on the website" });
const press = async () => { const s = await theSwitch(); await act(async () => { fireEvent.click(s); }); };

test('on, never changed: what it does, from when it counts, and no name; nothing is sent', async () => {
  answers.GET = [good()];
  render(<CoupleRateSetting />);
  expect((await theSwitch()).checked).toBe(true);
  expect(screen.getByText("On: the therapist gets the couple's rate.")).toBeTruthy();
  expect(screen.getByText(/A change counts for sessions booked from now on\. Sessions already booked do not change\. A session that was paid before a change but booked after it follows the new setting\./)).toBeTruthy();
  expect(screen.queryByText(/Last changed/)).toBeNull();
  expect(calls('GET')[0][0]).toMatch(/\/finance\/settings\/couple-rate$/);
  expect(calls('PUT')).toHaveLength(0);
});

test('turned off: true or false is sent, with koott-b\'s message and who changed it, in Indian time', async () => {
  answers.GET = [good()];
  answers.PUT = [good({ on: false, changed_at: '2026-12-20T20:30:00.000Z', changed_by: 'Asha Sample' }, SAVED)];
  render(<CoupleRateSetting />);
  await press();
  expect(JSON.parse(calls('PUT')[0][1].body)).toEqual({ on: false });
  expect(screen.getByRole('status').textContent).toBe(SAVED);
  expect((await theSwitch()).checked).toBe(false);
  expect(screen.getByText('Off: the therapist gets the rate for one person.')).toBeTruthy();
  expect(screen.getByText(/Last changed on 21 Dec 2026, 2:00\sam by Asha Sample\./i)).toBeTruthy();
});

test('a change by an unknown person: the time alone', async () => {
  answers.GET = [good({ changed_at: '2026-12-20T06:30:00.000Z' })];
  render(<CoupleRateSetting />);
  expect((await screen.findByText(/Last changed on/)).textContent).toMatch(/^Last changed on 20 Dec 2026, 12:00\spm\.$/i);
});

test('two presses before the first answer: one change', async () => {
  let done;
  answers.GET = [good()];
  answers.PUT = [() => new Promise((r) => { done = () => r(good({ on: false }, SAVED)); })];
  render(<CoupleRateSetting />);
  await press();
  expect(screen.getByRole('status').textContent).toBe('Saving…');
  expect((await theSwitch()).checked).toBe(true); // not shown as changed before koott-b says so
  await press();
  expect(calls('PUT')).toHaveLength(1);
  await act(async () => done());
  expect((await theSwitch()).checked).toBe(false);
});

test.each([
  [409, 'SETTING_CHANGED', 'Someone else is changing this setting right now. Please try again.'],
  [500, 'INTERNAL_ERROR', 'Could not save this setting. Please try again.'],
  [400, 'ON_OR_OFF', 'Choose on or off.'],
])('refused with %i: koott-b\'s sentence, and the setting read again', async (status, code, message) => {
  answers.GET = [good(), good({ changed_by: 'Asha Sample', changed_at: '2026-12-20T06:30:00.000Z' })];
  answers.PUT = [bad(status, code, message)];
  render(<CoupleRateSetting />);
  await press();
  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe(message));
  expect((await theSwitch()).checked).toBe(true);
  expect(calls('GET')).toHaveLength(2);
  expect(screen.getByText(/by Asha Sample/)).toBeTruthy();
});

test('no answer to the save, but it was saved: what koott-b has now, and no error', async () => {
  answers.GET = [good(), good({ on: false, changed_by: 'Asha Sample', changed_at: '2026-12-20T06:30:00.000Z' })];
  answers.PUT = [new TypeError('Failed to fetch')];
  render(<CoupleRateSetting />);
  await press();
  await waitFor(async () => expect((await theSwitch()).checked).toBe(false));
  expect(screen.queryByRole('alert')).toBeNull();
});

test('no answer to the save and none to the read after it: no switch that may be wrong', async () => {
  const failed = bad(500, 'INTERNAL_ERROR', 'Could not load this setting. Please try again.');
  answers.GET = [good(), failed, failed, failed, good({ on: false })]; // a read is tried three times
  answers.PUT = [new TypeError('Failed to fetch')];
  render(<CoupleRateSetting />);
  await press();
  expect((await screen.findByRole('alert', {}, { timeout: 10000 })).textContent).toContain('Could not load this setting. Please try again.');
  expect(screen.queryByRole('switch')).toBeNull();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Try again' })); });
  expect((await theSwitch()).checked).toBe(false);
}, 15000);

test('no answer to the save, which lands after the read: said so, and read again on a press', async () => {
  answers.GET = [good(), good(), good({ on: false })];
  answers.PUT = [new TypeError('Failed to fetch')];
  render(<CoupleRateSetting />);
  await press();
  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('There was no answer, so your change may still be saved. Press "Try again" to see the setting as it is now.'));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Try again' })); });
  expect((await theSwitch()).checked).toBe(false);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Couple sessions booked on the website' })); // not lost with the button
  expect(calls('PUT')).toHaveLength(1);
});

test('refused, and the read after it fails: the refusal is still told', async () => {
  const failed = bad(500, 'INTERNAL_ERROR', 'Could not load this setting. Please try again.');
  answers.GET = [good(), failed, failed, failed];
  answers.PUT = [bad(409, 'SETTING_CHANGED', 'Someone else is changing this setting right now. Please try again.')];
  render(<CoupleRateSetting />);
  await press();
  const alert = await screen.findByRole('alert', {}, { timeout: 10000 });
  expect(alert.textContent).toContain('Someone else is changing this setting right now. Please try again. Could not load this setting. Please try again.');
}, 15000);

test('koott-b does not have the setting yet: one quiet line, no error, no switch', async () => {
  answers.GET = [bad(404, undefined, 'Route not found')];
  render(<CoupleRateSetting />);
  expect(await screen.findByText('The setting for couple sessions booked on the website is not available yet.')).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.queryByRole('switch')).toBeNull();
});

test('an answer without a clear on or off is not shown as off', async () => {
  answers.GET = [answer(200, { success: true, data: {} })];
  render(<CoupleRateSetting />);
  expect((await screen.findByRole('alert')).textContent).toContain('Could not load this setting. Please try again.');
  expect(screen.queryByRole('switch')).toBeNull();
});
