/** @jest-environment jsdom */
import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockToast = { success: jest.fn(), error: jest.fn() };
jest.mock('../../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));

import BoardRoot from '@/components/admin/BoardRoot';
import useSavedViews, { clearSavedViewsCache, isDuplicateNameError } from '@/components/admin/kit/useSavedViews';
import userEvent from '@testing-library/user-event';
import SavedViews, { reorderPosition } from '@/components/admin/kit/SavedViews';
import { NUDGE_AFTER, USE_GAP_MS, clearViewUsage, recordUse, usageSignature } from '@/components/admin/kit/viewUsage';

const SHARED = [
  { id: 'shared:bookings:to-mark', page: 'bookings', name: 'To mark', filters: { status: ['pending'] }, shared: true },
];
const view = (id, name, position) => ({ id, page: 'bookings', name, filters: { status: ['booked'] }, position, created_at: `2026-12-0${position + 1}` });
const A = view('a', 'Mine A', 0);
const B = view('b', 'Mine B', 1);

const json = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  statusText: '',
  json: async () => body,
  text: async () => JSON.stringify(body),
});

/** Route fetch by method + path; each handler returns [status, body]. */
function serve(routes) {
  global.fetch = jest.fn(async (url, init = {}) => {
    const path = String(url).replace(/^https?:\/\/[^/]+\/api/, '');
    const key = `${init.method || 'GET'} ${path.split('?')[0]}`;
    const handler = routes[key];
    if (!handler) throw new Error(`no route for ${key}`);
    const [status, body] = handler(init.body ? JSON.parse(init.body) : undefined, path);
    return json(status, body);
  });
  return global.fetch;
}

const list = (mine, extra = {}) => () => [200, { success: true, data: { page: 'bookings', shared: SHARED, mine, ...extra } }];

beforeAll(() => jest.spyOn(console, 'log').mockImplementation(() => {}));
afterAll(() => console.log.mockRestore());

beforeEach(() => {
  clearSavedViewsCache();
  mockToast.success.mockReset();
  mockToast.error.mockReset();
});

test('loads shared and mine once; a second hook on the page reuses the cache', async () => {
  const fetch = serve({ 'GET /admin/views': list([A, B]) });
  const { result } = renderHook(() => useSavedViews('bookings'));
  expect(result.current.isLoading).toBe(true);
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  expect(result.current.shared).toEqual(SHARED);
  expect(result.current.mine.map((v) => v.id)).toEqual(['a', 'b']);
  expect(result.current.setupNeeded).toBe(false);
  expect(fetch.mock.calls[0][0]).toMatch(/\/admin\/views\?page=bookings$/);

  const second = renderHook(() => useSavedViews('bookings'));
  await waitFor(() => expect(second.result.current.isLoading).toBe(false));
  expect(second.result.current.mine).toHaveLength(2);
  expect(fetch).toHaveBeenCalledTimes(1);
});

test('setupNeeded: shared presets only', async () => {
  serve({ 'GET /admin/views': list([], { setupNeeded: true }) });
  const { result } = renderHook(() => useSavedViews('bookings'));
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  expect(result.current.setupNeeded).toBe(true);
  expect(result.current.shared).toHaveLength(1);
  expect(result.current.mine).toEqual([]);
});

test('create, rename, reorder and delete update local state from the answers', async () => {
  const C = view('c', 'Mine C', 2);
  const fetch = serve({
    'GET /admin/views': list([A, B]),
    'POST /admin/views': (body) => [201, { success: true, data: { ...C, name: body.name, filters: body.filters } }],
    'PATCH /admin/views/a': (body) =>
      body.position !== undefined
        ? [200, { success: true, data: { view: { ...A, position: 2 }, mine: [{ ...B, position: 0 }, { ...C, position: 1 }, { ...A, position: 2 }] } }]
        : [200, { success: true, data: { view: { ...A, name: body.name }, mine: [{ ...A, name: body.name }, B, C] } }],
    'DELETE /admin/views/b': () => [200, { success: true, data: { deleted: 'b' } }],
  });
  const { result } = renderHook(() => useSavedViews('bookings'));
  await waitFor(() => expect(result.current.isLoading).toBe(false));

  await act(async () => { await result.current.create('Mine C', { status: ['completed'] }); });
  expect(result.current.mine.map((v) => v.id)).toEqual(['a', 'b', 'c']);
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({ page: 'bookings', name: 'Mine C', filters: { status: ['completed'] } });

  await act(async () => { await result.current.rename('a', 'Renamed'); });
  expect(result.current.mine[0].name).toBe('Renamed');

  await act(async () => { await result.current.move('a', 2); });
  expect(result.current.mine.map((v) => v.id)).toEqual(['b', 'c', 'a']);
  expect(JSON.parse(fetch.mock.calls[3][1].body)).toEqual({ position: 2 });
  expect(fetch.mock.calls[3][1].method).toBe('PATCH');

  await act(async () => { await result.current.remove('b'); });
  expect(result.current.mine.map((v) => v.id)).toEqual(['c', 'a']);
  expect(fetch).toHaveBeenCalledTimes(5);
});

test('a duplicate name rejects with the 409 and leaves the list alone', async () => {
  serve({
    'GET /admin/views': list([A]),
    'POST /admin/views': () => [409, { success: false, message: 'You already have a view with this name.' }],
  });
  const { result } = renderHook(() => useSavedViews('bookings'));
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  let error;
  await act(async () => {
    try { await result.current.create('mine a', {}); } catch (e) { error = e; }
  });
  expect(isDuplicateNameError(error)).toBe(true);
  expect(error.message).toBe('You already have a view with this name.');
  expect(result.current.mine).toEqual([A]);
});

test('a 503 on a write turns setupNeeded on', async () => {
  serve({
    'GET /admin/views': list([]),
    'POST /admin/views': () => [503, { success: false, message: 'Saved views are not set up yet.' }],
  });
  const { result } = renderHook(() => useSavedViews('bookings'));
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  await act(async () => {
    await result.current.create('X', {}).catch(() => {});
  });
  expect(result.current.setupNeeded).toBe(true);
});

/* ------------------------------------------------------- SavedViews UI */

function urlFilters(params = {}) {
  return {
    params,
    applyParams: jest.fn(),
    matches: (flat) => JSON.stringify(flat) === JSON.stringify(params),
  };
}

test('SavedViews: highlights the matching view, applies on click, shows a 409 by the name field', async () => {
  serve({
    'GET /admin/views': list([A]),
    'POST /admin/views': () => [409, { success: false, message: 'You already have a view with this name.' }],
  });
  const filters = urlFilters({ status: ['pending'] });
  render(<BoardRoot><SavedViews page="bookings" filters={filters} /></BoardRoot>);

  const mine = await screen.findByRole('row', { name: 'Mine A' });
  // The server's shared presets are not shown: everyone starts with no views.
  expect(screen.queryByRole('button', { name: 'To mark' })).not.toBeInTheDocument();
  expect(mine).not.toHaveTextContent('(current)');
  await userEvent.click(within(mine).getByText('Mine A'));
  expect(filters.applyParams).toHaveBeenCalledWith({ status: ['booked'] });

  fireEvent.click(screen.getByRole('button', { name: 'Save current view' }));
  fireEvent.change(screen.getByLabelText('View name'), { target: { value: 'Mine A' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByText('You already have a view with this name.')).toBeInTheDocument();
  expect(screen.getByLabelText('View name')).toHaveAttribute('aria-invalid', 'true');
});

test('SavedViews: before the migration, no Save button and a quiet note', async () => {
  serve({ 'GET /admin/views': list([], { setupNeeded: true }) });
  render(<BoardRoot><SavedViews page="bookings" filters={urlFilters()} /></BoardRoot>);
  expect(await screen.findByText('Saving your own views isn’t set up yet.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'To mark' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Save current view' })).not.toBeInTheDocument();
});

test('reorderPosition: where a dropped view lands, or null when it stays put', () => {
  const ids = ['a', 'b', 'c', 'd'];
  expect(reorderPosition(ids, 'a', 'c', 'after')).toBe(2);
  expect(reorderPosition(ids, 'a', 'c', 'before')).toBe(1);
  expect(reorderPosition(ids, 'd', 'a', 'before')).toBe(0);
  expect(reorderPosition(ids, 'd', 'b', 'after')).toBe(2);
  expect(reorderPosition(ids, 'b', 'a', 'after')).toBeNull();
  expect(reorderPosition(ids, 'b', 'c', 'before')).toBeNull();
  expect(reorderPosition(ids, 'b', 'b', 'after')).toBeNull();
  expect(reorderPosition(ids, 'x', 'b', 'after')).toBeNull();
});

test('SavedViews: dragging a view (keyboard) sends one PATCH with its new position', async () => {
  const C = view('c', 'Mine C', 2);
  const fetch = serve({
    'GET /admin/views': list([A, B, C]),
    'PATCH /admin/views/a': (body) => [200, { success: true, data: { view: { ...A, position: body.position }, mine: [B, C, { ...A, position: 2 }] } }],
  });
  const user = userEvent.setup();
  render(<BoardRoot><SavedViews page="bookings" filters={urlFilters()} /></BoardRoot>);
  await screen.findByRole('row', { name: 'Mine A' });
  // Shared presets have no drag handle.
  expect(screen.queryByRole('button', { name: 'Drag To mark' })).not.toBeInTheDocument();

  const handle = screen.getByRole('button', { name: 'Drag Mine A' });
  act(() => handle.focus());
  await user.keyboard('{Enter}');
  // The drop places are drawn at once, but React Aria starts taking keys one animation frame
  // later and then focuses the first place: wait for that, or it takes the focus back from
  // the place chosen below (the test used to fail that way on a busy machine).
  await waitFor(() => expect(screen.getByRole('button', { name: /Insert between Mine A and Mine B/i })).toHaveFocus());
  const target = screen.getByRole('button', { name: /Insert after Mine C/i });
  act(() => target.focus());
  await user.keyboard('{Enter}');

  await waitFor(() => expect(screen.getAllByRole('row').map((r) => r.getAttribute('aria-label') ?? r.textContent)).toEqual(['Mine B', 'Mine C', 'Mine A']));
  const patches = fetch.mock.calls.filter(([, init]) => init?.method === 'PATCH');
  expect(patches).toHaveLength(1);
  expect(JSON.parse(patches[0][1].body)).toEqual({ position: 2 });
});

test('usageSignature: ignores search, sort and empty values; order does not matter', () => {
  expect(usageSignature({})).toBe('');
  expect(usageSignature({ search: 'asha', sort: 'created_at', order: 'asc' })).toBe('');
  expect(usageSignature({ status: 'completed', source: 'website' })).toBe(usageSignature({ source: 'website', status: 'completed', search: 'x' }));
});

test('SavedViews: after the same filters are used often, suggests saving them; Not now hides it', async () => {
  clearViewUsage('bookings');
  serve({ 'GET /admin/views': list([]) });
  const filters = urlFilters({ status: ['completed'] });
  const sig = usageSignature(filters.params);
  for (let i = 0; i < NUDGE_AFTER; i += 1) recordUse('bookings', sig, i * USE_GAP_MS * 2);
  // A use inside the gap doesn't count again.
  recordUse('bookings', sig, (NUDGE_AFTER - 1) * USE_GAP_MS * 2 + 1000);
  render(<BoardRoot><SavedViews page="bookings" filters={filters} /></BoardRoot>);
  expect(await screen.findByText('Save these filters as a view?')).toBeInTheDocument();
  expect(screen.getByText(`You’ve opened this list ${NUDGE_AFTER} times. A saved view brings it back in one click.`)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
  expect(screen.queryByText('Save these filters as a view?')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Save current view' })).toBeInTheDocument();
  clearViewUsage('bookings');
});
