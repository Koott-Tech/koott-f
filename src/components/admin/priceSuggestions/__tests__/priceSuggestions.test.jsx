/** @jest-environment jsdom */
// Story 5.3: HR suggests a price, Admin approves it. The words of a suggestion, the
// buttons (Admin's page only), and koott-b's eight answers in its own sentences.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ApiError } from '@/lib/api/errors';

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
globalThis.IntersectionObserver ??= class { observe() {} unobserve() {} disconnect() {} };
globalThis.CSS ??= { escape: (s) => String(s) };

const mockToast = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() });
jest.mock('../../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));
const mockApi = {
  getPriceSuggestions: jest.fn(), approvePriceSuggestion: jest.fn(), refusePriceSuggestion: jest.fn(),
  listViews: jest.fn(async () => ({ success: true, data: { shared: [], mine: [] } })),
};
jest.mock('../../../../lib/api/staff', () => ({ adminApi: new Proxy({}, { get: (_t, k) => (...a) => mockApi[k](...a) }) }));
jest.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(window.location.search), usePathname: () => '/admin/price-suggestions' }));

const mockForget = jest.fn();
jest.mock('../../bookings/useTherapistOptions', () => ({ clearTherapistOptionsCache: () => mockForget() }));

import PriceSuggestionsPage from '../PriceSuggestionsPage';
import { canApprove, canRefuse, confirmText, planNote, replacesNote, sideLines, whatOf } from '../suggestionFormat';

const HR = { id: 'u-hr', name: 'Test HR' };
const base = {
  id: 's1', kind: 'therapist_price', status: 'open', outdated: false, therapist: { id: 't1', name: 'Tara Sample' }, plan: null,
  old_price: 1500, new_price: 1800, old_sessions: null, new_sessions: null, psychiatry: null, switches_off: [],
  suggested_by: HR, suggested_at: '2026-12-26T12:00:00.000Z', decided_by: null, decided_at: null, replaces: null,
};
const answer = (...rows) => ({ success: true, data: { suggestions: rows, pagination: { page: 1, limit: 50, total: rows.length, totalPages: 1 } } });

beforeEach(() => {
  window.history.replaceState(null, '', '/admin/price-suggestions');
  Object.values(mockApi).forEach((m) => m.mockClear());
  mockToast.success.mockReset();
  mockToast.error.mockReset();
  mockApi.getPriceSuggestions.mockReset().mockResolvedValue(answer(base));
  mockApi.approvePriceSuggestion.mockReset();
  mockApi.refusePriceSuggestion.mockReset();
});

test('the words of each kind; the sessions also when they stay the same', () => {
  expect(confirmText(base)).toBe('Tara Sample. Price for a session: ₹1,500 to ₹1,800.');
  const plan = { id: 'p', name: '6 sessions', for_couple: false, validity_days: 90 };
  expect(sideLines({ ...base, kind: 'plan_price', plan, old_sessions: 6, new_sessions: 6 }, 'new')).toEqual(['₹1,800', '6 sessions']);
  expect(sideLines({ ...base, kind: 'plan_price', plan, old_sessions: 6, new_sessions: 8 }, 'new')).toEqual(['₹1,800', '8 sessions']);
  const fresh = { ...base, kind: 'new_plan', plan: { id: null, name: 'Couple 3', for_couple: true, validity_days: 60 }, old_price: null, new_sessions: 3 };
  expect([whatOf(fresh), planNote(fresh), sideLines(fresh, 'old'), sideLines(fresh, 'new')]).toEqual(['New plan: Couple 3', 'For couples · Valid for 60 days', ['—'], ['₹1,800', '3 sessions']]);
  expect(confirmText({ ...base, kind: 'delete_plan', plan, new_price: null, old_sessions: 6 })).toBe('Tara Sample. Delete plan: 6 sessions: ₹1,500, 6 sessions to —.');
  const psychiatry = { old: { price15: 700, price30: null, bundles: [] }, new: { price15: 800, price30: 1400, bundles: [{ sessions: 3, price: 2300 }] } };
  const doc = { ...base, kind: 'psychiatry_prices', old_price: null, new_price: null, psychiatry };
  expect(sideLines(doc, 'old')).toEqual(['15 min: ₹700', '30 min: —']);
  expect(sideLines(doc, 'new')).toEqual(['15 min: ₹800', '30 min: ₹1,400', '3 × 15 min: ₹2,300']);
});

test('replaces, and who may be decided', () => {
  expect(replacesNote(base)).toBe('');
  expect(replacesNote({ replaces: { id: 'x', new_price: 1700, psychiatry: null, suggested_by: HR } })).toBe('Took the place of ₹1,700 (Test HR)');
  expect(replacesNote({ replaces: { id: 'x', new_price: null, psychiatry: { price15: 750, price30: 1300, bundles: [] }, suggested_by: { id: 'y', name: null } } })).toBe('Took the place of 15 min: ₹750, 30 min: ₹1,300');
  expect([canApprove(base), canRefuse(base)]).toEqual([true, true]);
  expect([canApprove({ ...base, outdated: true }), canRefuse({ ...base, outdated: true })]).toEqual([false, true]);
  expect([canApprove({ ...base, status: 'approved' }), canRefuse({ ...base, status: 'approved' })]).toEqual([false, false]);
});

const table = () => screen.findByRole('table', { name: 'Price suggestions' });
/** The row's own button, then the confirm window's. */
async function press(action) {
  fireEvent.click((await within(await table()).findAllByRole('button', { name: action }))[0]);
  const dialog = await screen.findByRole('alertdialog');
  fireEvent.click(within(dialog).getByRole('button', { name: action }));
  return dialog;
}

test('HR sees the list and no buttons', async () => {
  render(<PriceSuggestionsPage />);
  expect(await within(await table()).findByText('Tara Sample')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Approve|Refuse|actions/i })).toBeNull();
  expect(mockApi.getPriceSuggestions).toHaveBeenCalledWith({ page: 1, limit: 50 });
});

test('a decided one names who decided and has no buttons, also for Admin', async () => {
  window.history.replaceState(null, '', '/admin/price-suggestions?status=decided');
  mockApi.getPriceSuggestions.mockResolvedValue(answer({ ...base, status: 'refused', decided_by: { id: 'a', name: 'Test Admin' }, decided_at: '2026-12-26T13:00:00.000Z' }));
  render(<PriceSuggestionsPage canDecide />);
  expect(await within(await table()).findByText('Test Admin')).toBeInTheDocument();
  expect(mockApi.getPriceSuggestions).toHaveBeenCalledWith({ status: 'decided', page: 1, limit: 50 });
  expect(screen.queryByRole('button', { name: /^(Approve|Refuse)$/ })).toBeNull();
});

test('Approve asks first, shows koott-b’s whole answer until it is closed, and loads the list again', async () => {
  const message = 'Approved. The new price counts from now on. Not changed: “Single Session” at ₹1,200.';
  mockApi.approvePriceSuggestion.mockResolvedValue({ success: true, message, data: { suggestion: { ...base, status: 'approved' } } });
  render(<PriceSuggestionsPage canDecide />);
  mockApi.getPriceSuggestions.mockResolvedValue(answer());
  const dialog = await press('Approve');
  expect(dialog).toHaveTextContent('Tara Sample. Price for a session: ₹1,500 to ₹1,800.');
  await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith(message, { duration: Infinity }));
  expect(mockApi.approvePriceSuggestion).toHaveBeenCalledWith('s1', []);
  expect(await screen.findByText('No open price suggestions.')).toBeInTheDocument();
});

test('an outdated one can only be refused', async () => {
  mockApi.getPriceSuggestions.mockResolvedValue(answer({ ...base, outdated: true }));
  mockApi.refusePriceSuggestion.mockResolvedValue({ success: true, message: 'Refused. The price stays as it is.', data: {} });
  render(<PriceSuggestionsPage canDecide />);
  expect(await within(await table()).findByText('Outdated')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
  await press('Refuse');
  await waitFor(() => expect(mockApi.refusePriceSuggestion).toHaveBeenCalledWith('s1'));
  await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith('Refused. The price stays as it is.', undefined));
});

// Status, code, koott-b's sentence, then: the list again | outdated | the window stays.
test.each([
  [404, 'SUGGESTION_GONE', 'This suggestion is no longer there. Please reload the page.', 'again'],
  [409, 'SUGGESTION_DECIDED', 'Someone already decided this suggestion, or a newer one took its place. Please reload the page.', 'again'],
  [500, 'DECISION_NOT_CERTAIN', 'It is not certain that this was saved. Please reload the page and look.', 'again'],
  [409, 'PLANS_CHANGED', 'The plans that this switches off have changed. Nothing was approved. Please reload the page and look again.', 'again'],
  [0, 'network', 'Unable to connect to the server while calling /admin.', 'again', true],
  [504, 'invalid_json', 'Unexpected token \'<\' is not valid JSON', 'again', true],
  [403, 'FORBIDDEN', 'Only Admin can do this.', 'stays'],
  [409, 'PRICE_CHANGED', 'The price has changed since this was suggested, so it was not approved. Nothing was changed. Please refuse it, or ask for a new suggestion.', 'outdated'],
  [409, 'PLAN_GONE', 'This plan is no longer there, so nothing was approved. Please refuse the suggestion.', 'outdated'],
  [500, 'DECISION_NOT_SAVED', 'This could not be saved. Nothing was changed. Please try again.', 'stays'],
  [503, 'DATABASE_UPDATE_NEEDED', 'Prices can’t be suggested or approved yet, because an update of the database is missing. Nothing was saved. Please tell the technical team.', 'stays'],
  [503, 'NOT_SAVED', 'Koott is closed for changes for a short time. Nothing was saved.', 'stays'],
])('%s %s: koott-b’s sentence is shown, then: %s', async (status, code, said, then, unclear = false) => {
  const message = unclear ? 'It is not certain that this was saved. Please reload the page and look.' : said;
  mockApi.approvePriceSuggestion.mockRejectedValue(new ApiError(said, { status, code, ...(status && code !== 'invalid_json' ? { body: { success: false, message, code } } : {}) }));
  render(<PriceSuggestionsPage canDecide />);
  await press('Approve');
  await waitFor(() => expect(mockToast.error).toHaveBeenCalledWith(message, { duration: Infinity }));
  if (then === 'stays') {
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(mockApi.getPriceSuggestions).toHaveBeenCalledTimes(1);
    return;
  }
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  await waitFor(() => expect(mockApi.getPriceSuggestions).toHaveBeenCalledTimes(then === 'again' ? 2 : 1));
  if (then === 'outdated') {
    expect(within(await table()).getByText('Outdated')).toBeInTheDocument();
    expect(within(await table()).getByText(message)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
  }
});

test('503 on the list: koott-b’s sentence and Try again, not an empty list', async () => {
  const message = 'Prices can’t be suggested or approved yet, because an update of the database is missing. Nothing was saved. Please tell the technical team.';
  mockApi.getPriceSuggestions.mockRejectedValue(new ApiError(message, { status: 503, code: 'DATABASE_UPDATE_NEEDED', body: { success: false } }));
  render(<PriceSuggestionsPage canDecide />);
  expect(await screen.findByRole('alert')).toHaveTextContent(message);
  expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  expect(screen.queryByText('No open price suggestions.')).toBeNull();
});

test('approving psychiatry prices names every plan that goes off, and sends exactly those; refusing names none', async () => {
  const psychiatry = { old: { price15: 700, price30: 1200, bundles: [] }, new: { price15: 800, price30: 1400, bundles: [] } };
  const off = [{ id: 'pl-7', name: 'Therapy 6', sessions: 6, price: 8100 }, { id: 'pl-8', name: 'Single', sessions: 1, price: null }];
  mockApi.getPriceSuggestions.mockResolvedValue(answer({ ...base, kind: 'psychiatry_prices', old_price: null, new_price: null, psychiatry, switches_off: off }));
  mockApi.approvePriceSuggestion.mockResolvedValue({ success: true, message: 'Approved. The new price counts from now on. 2 plans were switched off.', data: { switched_off: 2 } });
  render(<PriceSuggestionsPage canDecide />);
  const dialog = await press('Approve');
  expect(within(dialog).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Therapy 6, 6 sessions, ₹8,100', 'Single, 1 session, —']);
  await waitFor(() => expect(mockApi.approvePriceSuggestion).toHaveBeenCalledWith('s1', ['pl-7', 'pl-8']));
});

const FOLLOWS = [{ id: 'pl-1', name: 'Single Session', old: 1500, new: 1800 }];
test.each([
  ['one plan follows: it is named', 'Approve', { also_changes: FOLLOWS }, ['Single Session: ₹1,500 to ₹1,800']],
  ['a plan without a price until now follows', 'Approve', { also_changes: [{ ...FOLLOWS[0], old: null }] }, ['Single Session: — to ₹1,800']],
  ['no plan follows', 'Approve', { also_changes: [] }, []],
  ['an older koott-b without the field', 'Approve', {}, []],
  ['a refusal changes nothing', 'Refuse', { also_changes: FOLLOWS }, []],
])('the plan whose price follows the therapist’s: %s', async (_, action, more, lines) => {
  mockApi.getPriceSuggestions.mockResolvedValue(answer({ ...base, ...more }));
  const call = action === 'Approve' ? mockApi.approvePriceSuggestion : mockApi.refusePriceSuggestion;
  call.mockResolvedValue({ success: true, message: 'Done.', data: {} });
  render(<PriceSuggestionsPage canDecide />);
  if (action === 'Refuse') { // an open one has Refuse in its menu only
    fireEvent.click(within(await table()).getByRole('button', { name: /^More actions/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Refuse' }));
  } else fireEvent.click((await within(await table()).findAllByRole('button', { name: 'Approve' }))[0]);
  const dialog = await screen.findByRole('alertdialog');
  expect(within(dialog).queryAllByRole('listitem').map((li) => li.textContent)).toEqual(lines);
  expect(Boolean(within(dialog).queryByText('Also changes:'))).toBe(lines.length > 0);
  expect(within(dialog).queryByText('Switches off:')).toBeNull();
  fireEvent.click(within(dialog).getByRole('button', { name: action }));
  await waitFor(() => expect(call).toHaveBeenCalledWith(...(action === 'Approve' ? ['s1', []] : ['s1'])));
});

test('the confirm window says for whom a new plan is, how long it is valid, and what it took the place of', async () => {
  mockApi.getPriceSuggestions.mockResolvedValue(answer({
    ...base, kind: 'new_plan', plan: { id: null, name: 'Couple 3', for_couple: true, validity_days: 60 }, old_price: null, new_sessions: 3, switches_off: undefined,
    replaces: { id: 'x', new_price: 1700, psychiatry: null, suggested_by: HR },
  }));
  mockApi.approvePriceSuggestion.mockResolvedValue({ success: true, message: 'Approved.', data: {} });
  render(<PriceSuggestionsPage canDecide />);
  const dialog = await press('Approve');
  expect(dialog).toHaveTextContent('New plan: Couple 3: — to ₹1,800, 3 sessions.');
  expect(dialog).toHaveTextContent('For couples · Valid for 60 days');
  expect(dialog).toHaveTextContent('Took the place of ₹1,700 (Test HR)');
  expect(dialog).not.toHaveTextContent('Switches off');
  await waitFor(() => expect(mockApi.approvePriceSuggestion).toHaveBeenCalledWith('s1', []));
});

test('a refresh that fails: the old rows and their buttons go, an error is there instead', async () => {
  render(<PriceSuggestionsPage canDecide />);
  await within(await table()).findByText('Tara Sample');
  mockApi.getPriceSuggestions.mockRejectedValue(new ApiError('Unexpected token', { status: 504, code: 'invalid_json' }));
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  expect(await screen.findByText('Couldn’t load this list.')).toBeInTheDocument();
  expect(screen.queryByText(/Unexpected token/)).toBeNull();
  expect(screen.queryByText('Tara Sample')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
  mockApi.getPriceSuggestions.mockReturnValue(new Promise(() => {})); // Try again, and no answer yet
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(screen.queryByText('Couldn’t load this list.')).toBeNull());
  expect(screen.queryByText('Tara Sample')).toBeNull();
});

test('after a decision its row goes at once, also when an older answer still calls it open; the prices are read anew', async () => {
  mockApi.approvePriceSuggestion.mockResolvedValue({ success: true, message: 'Approved.', data: {} });
  render(<PriceSuggestionsPage canDecide />);
  await within(await table()).findByText('Tara Sample');
  let answerLater;
  mockApi.getPriceSuggestions.mockReturnValue(new Promise((resolve) => { answerLater = resolve; }));
  await press('Approve');
  await waitFor(() => expect(mockToast.success).toHaveBeenCalled());
  expect(mockForget).toHaveBeenCalled();
  expect(screen.queryByText('Tara Sample')).toBeNull();
  answerLater(answer(base, { ...base, id: 's2', therapist: { id: 't2', name: 'Omar Sample' } }));
  expect(await screen.findByText('Omar Sample')).toBeInTheDocument();
  expect(screen.queryByText('Tara Sample')).toBeNull();
});

test('an empty answer is not a yes: not certain, and the list again', async () => {
  mockApi.approvePriceSuggestion.mockResolvedValue(null);
  render(<PriceSuggestionsPage canDecide />);
  await press('Approve');
  await waitFor(() => expect(mockToast.error).toHaveBeenCalledWith('It is not certain that this was saved. Please reload the page and look.', { duration: Infinity }));
  expect(mockToast.success).not.toHaveBeenCalled();
  await waitFor(() => expect(mockApi.getPriceSuggestions).toHaveBeenCalledTimes(2));
});

test('Refuse that is refused: the sentence, and the window stays', async () => {
  const message = 'This could not be saved. Nothing was changed. Please try again.';
  mockApi.getPriceSuggestions.mockResolvedValue(answer({ ...base, outdated: true }));
  mockApi.refusePriceSuggestion.mockRejectedValue(new ApiError(message, { status: 500, code: 'DECISION_NOT_SAVED', body: { success: false } }));
  render(<PriceSuggestionsPage canDecide />);
  await press('Refuse');
  await waitFor(() => expect(mockToast.error).toHaveBeenCalledWith(message, { duration: Infinity }));
  expect(screen.getByRole('alertdialog')).toBeInTheDocument();
});

test('the ids are those of the open window, also when the list comes again meanwhile', async () => {
  const doc = { ...base, kind: 'psychiatry_prices', psychiatry: { old: null, new: { price15: 1, price30: 2, bundles: [] } } };
  mockApi.getPriceSuggestions.mockResolvedValue(answer({ ...doc, switches_off: [{ id: 'a', name: 'A', sessions: 1, price: 1 }] }));
  mockApi.approvePriceSuggestion.mockResolvedValue({ success: true, message: 'Approved.' });
  render(<PriceSuggestionsPage canDecide />);
  const refresh = await screen.findByRole('button', { name: 'Refresh' });
  fireEvent.click((await within(await table()).findAllByRole('button', { name: 'Approve' }))[0]);
  const dialog = await screen.findByRole('alertdialog');
  mockApi.getPriceSuggestions.mockResolvedValue(answer({ ...doc, switches_off: [{ id: 'b', name: 'B', sessions: 1, price: 1 }] }));
  fireEvent.click(refresh);
  await waitFor(() => expect(mockApi.getPriceSuggestions).toHaveBeenCalledTimes(2));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Approve' }));
  await waitFor(() => expect(mockApi.approvePriceSuggestion).toHaveBeenCalledWith('s1', ['a']));
});

test('a kind this page does not know cannot be approved', () => {
  expect([canApprove({ ...base, kind: 'other' }), canRefuse({ ...base, kind: 'other' })]).toEqual([false, true]);
});

test('a list of 60: the second page is added', async () => {
  const rows = Array.from({ length: 60 }, (_, i) => ({ ...base, id: `s${i}`, therapist: { id: `t${i}`, name: `Person ${i}` } }));
  const pages = jest.fn(async ({ page, limit }) => ({ success: true, data: { suggestions: rows.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: 60, totalPages: 2 } } }));
  mockApi.getPriceSuggestions.mockImplementation(pages);
  const seen = [];
  const Original = globalThis.IntersectionObserver;
  globalThis.IntersectionObserver = class { constructor(cb) { seen.push(cb); } observe() {} unobserve() {} disconnect() {} };
  try {
    render(<PriceSuggestionsPage canDecide />);
    await within(await table()).findByText('Person 0');
    const more = screen.queryByRole('button', { name: /load more/i });
    if (more) fireEvent.click(more);
    else await waitFor(() => { seen.at(-1)([{ isIntersecting: true }]); expect(pages).toHaveBeenCalledWith({ page: 2, limit: 50 }); });
    await waitFor(() => expect(pages).toHaveBeenLastCalledWith({ page: 2, limit: 50 }));
    expect(screen.getByText(/60/)).toBeInTheDocument();
  } finally {
    globalThis.IntersectionObserver = Original;
  }
});

test('an old koott-b without this address (404) or that refuses HR (403): its sentence, no empty list', async () => {
  for (const [status, message] of [[404, 'Route not found'], [403, 'Access denied']]) {
    mockApi.getPriceSuggestions.mockRejectedValue(new ApiError(message, { status, body: { success: false } }));
    const view = render(<PriceSuggestionsPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.queryByText('No open price suggestions.')).toBeNull();
    view.unmount();
  }
});
