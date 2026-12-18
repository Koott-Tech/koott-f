/** @jest-environment jsdom */
// Story 8.1, requirement 5: /admin/plans on BoardUI parts. The list in order
// with status and what koott-b says is missing (one GET /admin/plans, the
// therapist types from one GET /admin/tags when a form opens, nothing per row),
// the form with every field koott-b takes and its 400 under the field it names,
// a confirmation before a price change, move up / down (PUT sort_order on the
// two plans), retire with Undo and restore, and the error state with koott-b's
// message. The data comes from the mock backend (8.1-B's shapes).
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { SEED_PLANS, adminPlans, adminTags } from '../../../../../e2e/support/mock/fixtures/plans.mjs';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
globalThis.IntersectionObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
globalThis.CSS ??= { escape: (s) => String(s) };

const mockToast = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() });
jest.mock('../../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));

const mockFetch = jest.fn();
jest.mock('../../../../lib/api/staff', () => ({ staffFetch: (...a) => mockFetch(...a), adminApi: {} }));

import { ApiError } from '../../../../lib/api/errors';
import { clearCachedLoad } from '../../kit/useCachedLoad';
import PlansPage from '../PlansPage';
import {
  changedBody, moveSteps, planBody, planValues, priceChange, priceChangeText, saleState, validatePlan,
} from '../plansData';

const calls = (method) => mockFetch.mock.calls.filter(([, o]) => (o?.method || 'GET') === method);
let plans;

beforeEach(() => {
  clearCachedLoad();
  plans = SEED_PLANS().map((p) => ({ ...p }));
  mockFetch.mockReset();
  mockToast.success.mockReset();
  mockToast.error.mockReset();
  mockFetch.mockImplementation(async (path, { method = 'GET', body } = {}) => {
    if (method === 'GET' && path === '/admin/plans') return adminPlans({ plans });
    if (method === 'GET' && path === '/admin/tags') return adminTags();
    const id = path.split('/')[3];
    const row = plans.find((p) => p.id === id);
    if (method === 'PUT') {
      Object.assign(row, body);
      return { plan: adminPlans({ plans }).plans.find((p) => p.id === id), changed: true };
    }
    if (method === 'POST' && path.endsWith('/retire')) {
      row.status = 'retired';
      return { plan: adminPlans({ plans }).plans.find((p) => p.id === id), changed: true };
    }
    if (method === 'POST') return { plan: { ...SEED_PLANS()[6], id: 'new-1', ...body, buyable: false, missing: [] } };
    throw new Error(`unexpected ${method} ${path}`);
  });
});

const table = () => screen.findByRole('table', { name: 'Plans' });
const rowOf = (t, name) => within(t).getByText(name, { selector: 'span' }).closest('tr');
const names = (t) => within(t).getAllByRole('row').slice(1).map((r) => r.querySelector('td span span')?.textContent);
async function rowAction(t, name, action) {
  fireEvent.click(within(rowOf(t, name)).getByRole('button', { name: `More actions for ${name}` }));
  fireEvent.click(await screen.findByText(action));
}

describe('plansData', () => {
  test('what the list says a plan can be sold as', () => {
    expect(saleState({ kind: 'package', buyable: true, missing: [] })).toEqual({ label: 'Buyable', color: 'lime' });
    expect(saleState({ kind: 'package', buyable: false, missing: ['sessions'] }).label).toBe('Missing: sessions');
    expect(saleState({ kind: 'package', buyable: false, missing: ['price', 'validity'] }).label).toBe('Missing: price, validity');
    expect(saleState({ kind: 'package', buyable: false, missing: [] }).label).toBe('Buyable once on sale');
    expect(saleState({ kind: 'per_session', buyable: false, missing: [] })).toBeNull();
  });

  test('form values and bodies: every field koott-b takes; an edit sends only what changed', () => {
    const [single, pack] = SEED_PLANS();
    expect(planBody(planValues(pack))).toEqual({
      name: '3 Session Pack', slug: 'three-session-pack', kind: 'package', status: 'on_sale', price: null, unit: '', note: 'Three sessions',
      features: ['Three counselling sessions', 'Use them at your own pace'], highlight: false, session_count: 3, validity_days: null, therapist_types: [], sort_order: 20,
    });
    const v = { ...planValues(single), price: '799', features: 'A\n\n B \n' };
    expect(changedBody(single, v)).toEqual({ price: 799, features: ['A', 'B'] });
    expect(changedBody(single, planValues(single))).toEqual({});
  });

  test('a price change and its confirmation line (copy-review line)', () => {
    const [single, pack] = SEED_PLANS();
    expect(priceChange(single, planValues(single))).toBeNull();
    expect(priceChangeText(priceChange(single, { ...planValues(single), price: '799' })))
      .toBe('Change the price of Single Session from ₹749 to ₹799? People who already bought it keep what they paid.');
    expect(priceChange(pack, { ...planValues(pack), price: '2499' })).toEqual({ name: '3 Session Pack', from: 'no price', to: '₹2,499' });
    expect(priceChange(null, { price: '1' })).toBeNull();
  });

  test('the checks before a save follow koott-b\'s rules and words', () => {
    expect(validatePlan({ ...planValues(SEED_PLANS()[0]), name: ' ', slug: 'Bad Slug', price: '-1', session_count: '0', validity_days: '1.5', sort_order: 'x' })).toEqual({
      name: 'Name is required.',
      slug: 'Slug may use lower-case letters, digits and single hyphens.',
      price: 'Price must be 0 or more.',
      session_count: 'Sessions must be a whole number, 1 or more.',
      validity_days: 'Validity must be a whole number of days, 1 or more.',
      sort_order: 'Order must be a whole number.',
    });
  });

  test('moving swaps the two plans\' order; none past either end', () => {
    const rows = SEED_PLANS();
    expect(moveSteps(rows, rows[1], -1)).toEqual([[rows[1].id, 10], [rows[0].id, 20]]);
    expect(moveSteps(rows, rows[0], -1)).toBeNull();
    expect(moveSteps(rows, rows[7], 1)).toBeNull();
    const tied = [{ id: 'a', sort_order: 5 }, { id: 'b', sort_order: 5 }];
    expect(moveSteps(tied, tied[1], -1)).toEqual([['b', 5], ['a', 6]]);
  });
});

describe('PlansPage', () => {
  test('lists every plan in order with status and what is missing, from one request', async () => {
    render(<PlansPage />);
    const t = await table();
    expect(screen.getByRole('heading', { level: 1, name: 'Plans' })).toBeInTheDocument();
    await waitFor(() => expect(names(t)).toEqual(['Single Session', '3 Session Pack', 'Well being', 'Well Being +', 'Wellbeing', 'Wellbeing +', 'Family Pack (e2e)', 'Starter Pack (e2e)']));
    const pack = within(rowOf(t, '3 Session Pack'));
    expect(pack.getByText('On sale')).toBeInTheDocument();
    expect(pack.getByText('Missing: price, validity')).toBeInTheDocument();
    expect(within(rowOf(t, 'Wellbeing')).getByText('Missing: sessions')).toBeInTheDocument();
    expect(within(rowOf(t, 'Wellbeing')).getByText('₹6,999')).toBeInTheDocument();
    expect(within(rowOf(t, 'Wellbeing')).getByText('45 days')).toBeInTheDocument();
    expect(within(rowOf(t, 'Family Pack (e2e)')).getByText('Draft')).toBeInTheDocument();
    expect(within(rowOf(t, 'Family Pack (e2e)')).getByText('Buyable once on sale')).toBeInTheDocument();
    expect(within(rowOf(t, 'Starter Pack (e2e)')).getByText('Retired')).toBeInTheDocument();
    expect(mockFetch.mock.calls.map(([p]) => p)).toEqual(['/admin/plans']);
  });

  test('a server error shows the error state with koott-b\'s message', async () => {
    mockFetch.mockImplementation(async () => { throw new ApiError('Could not load plans. Please try again.', { status: 500 }); });
    render(<PlansPage />);
    expect(await screen.findByText('Could not load plans. Please try again.')).toBeInTheDocument();
  });

  test('Move up swaps the two plans\' order with two PUTs', async () => {
    render(<PlansPage />);
    const t = await table();
    await waitFor(() => expect(names(t)[1]).toBe('3 Session Pack'));
    await rowAction(t, '3 Session Pack', 'Move up');
    await waitFor(() => expect(calls('PUT').map(([p, o]) => [p, o.body])).toEqual([
      ['/admin/plans/5b0c3a1e-0002-4a00-8000-000000000002', { sort_order: 10 }],
      ['/admin/plans/5b0c3a1e-0001-4a00-8000-000000000001', { sort_order: 20 }],
    ]));
    await waitFor(() => expect(names(t).slice(0, 2)).toEqual(['3 Session Pack', 'Single Session']));
    expect(mockToast.success).toHaveBeenCalledWith('3 Session Pack moved up.');
  });

  test('Retire runs at once with Undo; a retired plan offers Restore (back as a draft)', async () => {
    render(<PlansPage />);
    const t = await table();
    await waitFor(() => expect(names(t)).toContain('Well being'));
    await rowAction(t, 'Well being', 'Retire');
    await waitFor(() => expect(calls('POST').map(([p]) => p)).toEqual(['/admin/plans/5b0c3a1e-0003-4a00-8000-000000000003/retire']));
    await waitFor(() => expect(within(rowOf(t, 'Well being')).getByText('Retired')).toBeInTheDocument());
    const undo = mockToast.success.mock.calls.at(-1)[1].actions[0];
    await act(() => undo.onClick());
    expect(calls('PUT').at(-1)).toEqual(['/admin/plans/5b0c3a1e-0003-4a00-8000-000000000003', { method: 'PUT', body: { status: 'on_sale' } }]);

    await rowAction(t, 'Starter Pack (e2e)', 'Restore');
    await waitFor(() => expect(calls('PUT').at(-1)).toEqual(['/admin/plans/5b0c3a1e-0008-4a00-8000-000000000008', { method: 'PUT', body: { status: 'draft' } }]));
    await waitFor(() => expect(within(rowOf(t, 'Starter Pack (e2e)')).getByText('Draft')).toBeInTheDocument());
  });

  test('a price change asks first: Keep price sends nothing; Change price saves it', async () => {
    render(<PlansPage />);
    const t = await table();
    await waitFor(() => expect(names(t)).toContain('Single Session'));
    fireEvent.click(within(rowOf(t, 'Single Session')).getByRole('button', { name: 'Edit' }));
    const form = await screen.findByRole('dialog', { name: 'Edit plan' });
    await waitFor(() => expect(within(form).getByRole('checkbox', { name: 'Senior Psychologist' })).toBeInTheDocument());
    const price = within(form).getByRole('spinbutton', { name: /Price/ });
    fireEvent.change(price, { target: { value: '799' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Save changes' }));
    let ask = await screen.findByRole('alertdialog');
    expect(ask).toHaveTextContent('Change the price of Single Session from ₹749 to ₹799? People who already bought it keep what they paid.');
    fireEvent.click(within(ask).getByRole('button', { name: 'Keep price' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(calls('PUT')).toHaveLength(0);
    expect(screen.getByRole('dialog', { name: 'Edit plan' })).toBeInTheDocument();

    fireEvent.click(await within(form).findByRole('button', { name: 'Save changes' }));
    ask = await screen.findByRole('alertdialog');
    fireEvent.click(within(ask).getByRole('button', { name: 'Change price' }));
    await waitFor(() => expect(calls('PUT').map(([p, o]) => [p, o.body])).toEqual([['/admin/plans/5b0c3a1e-0001-4a00-8000-000000000001', { price: 799 }]]));
    await waitFor(() => expect(within(rowOf(t, 'Single Session')).getByText('₹799')).toBeInTheDocument());
    expect(mockFetch.mock.calls.filter(([p]) => p === '/admin/tags')).toHaveLength(1);
  });

  test('New plan: koott-b\'s 400 shows under the field it names; then it is created as a draft', async () => {
    render(<PlansPage />);
    await table();
    let refused = true;
    const base = mockFetch.getMockImplementation();
    mockFetch.mockImplementation(async (path, o = {}) => {
      if (o.method === 'POST' && refused) {
        refused = false;
        throw new ApiError('That slug is already used by another plan.', { status: 400, code: 'PLAN_SLUG_TAKEN', body: { success: false, message: 'That slug is already used by another plan.', code: 'PLAN_SLUG_TAKEN', field: 'slug' } });
      }
      return base(path, o);
    });
    fireEvent.click(screen.getByRole('button', { name: 'New plan' }));
    const form = await screen.findByRole('dialog', { name: 'New plan' });
    fireEvent.change(within(form).getByRole('textbox', { name: /^Name/ }), { target: { value: 'Couples Pack' } });
    fireEvent.change(within(form).getByRole('textbox', { name: /^Slug/ }), { target: { value: 'wellbeing' } });
    fireEvent.change(within(form).getByRole('spinbutton', { name: /Price/ }), { target: { value: '8000' } });
    await waitFor(() => expect(within(form).getByRole('checkbox', { name: 'Couples Therapist' })).toBeInTheDocument());
    fireEvent.click(within(form).getByRole('checkbox', { name: 'Couples Therapist' }));
    fireEvent.click(within(form).getByRole('button', { name: 'Create plan' }));
    expect(await within(form).findByText('That slug is already used by another plan.')).toBeInTheDocument();
    fireEvent.change(within(form).getByRole('textbox', { name: /^Slug/ }), { target: { value: 'couples-pack' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Create plan' }));
    await waitFor(() => expect(calls('POST')).toHaveLength(2));
    expect(calls('POST')[1][1].body).toEqual({
      name: 'Couples Pack', slug: 'couples-pack', kind: 'package', status: 'draft', price: 8000, unit: '', note: '', features: [],
      highlight: false, session_count: null, validity_days: null, therapist_types: ['couples-therapist'],
    });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith('Couples Pack created.'));
  });
});
