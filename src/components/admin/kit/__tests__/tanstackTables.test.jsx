/** @jest-environment jsdom */
// Story 13.7, criterion 5: the two staff tables built on @tanstack/react-table
// sort, filter and page to the same rows in the same order across the v8 → v9
// upgrade. The expected rows below were recorded on v8.21.3, before it.
//
//   - BoardUI data table (DataTableExample, /admin/board-kit): TanStack sorts
//     and pages; the toolbar filters.
//   - Admin kit table (AdminTable in KitTableDemo, /admin/kit/table): the list
//     sorts, filters and pages (infinite scroll); TanStack renders the rows.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

// Pagination measures its own width.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const mockToast = { success: jest.fn(), error: jest.fn() };
jest.mock('../../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));

// Every adminApi method is a spy; only listViews (saved views) may be called.
jest.mock('../../../../lib/backendApi.js', () => ({
  adminApi: new Proxy(
    {},
    {
      get: (_, name) => async (...args) => {
        if (name === 'listViews') return { success: true, data: { shared: [], mine: [] } };
        throw new Error(`unexpected adminApi.${String(name)}(${JSON.stringify(args)})`);
      },
    },
  ),
}));

jest.mock('next/navigation', () => {
  const React = require('react');
  const listeners = new Set();
  const notify = () => listeners.forEach((l) => l());
  for (const name of ['replaceState', 'pushState']) {
    const original = window.history[name].bind(window.history);
    window.history[name] = (...args) => {
      original(...args);
      notify();
    };
  }
  window.addEventListener('popstate', notify);
  const subscribe = (l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  return {
    useSearchParams: () => {
      const search = React.useSyncExternalStore(subscribe, () => window.location.search);
      return React.useMemo(() => new URLSearchParams(search), [search]);
    },
  };
});

import BoardRoot from '@/components/admin/BoardRoot';
import { clearSavedViewsCache } from '@/components/admin/kit';
import KitTableDemo from '@/components/admin/kitDemo/KitTableDemo';
import { DataTableExample } from '@/components/board/application/data-table/data-table';

/* ------------------------------------------------- BoardUI data table */

const customerNames = (container) =>
  [...container.querySelectorAll('tbody tr')].map((tr) => tr.querySelector('span.truncate')?.textContent ?? '');

test('BoardUI data table: sort by price (first click high → low, then low → high), search, then page 2 (rows as on v8)', async () => {
  const { container } = render(<DataTableExample showSizeToggle={false} />);

  expect(screen.getByText('48 customers')).toBeInTheDocument();
  expect(customerNames(container)).toEqual(EXPECTED.board.initial);

  fireEvent.click(screen.getByRole('button', { name: /^Price/ }));
  expect(customerNames(container)).toEqual(EXPECTED.board.priceHighToLow);

  fireEvent.click(screen.getByRole('button', { name: /^Price/ }));
  expect(customerNames(container)).toEqual(EXPECTED.board.priceLowToHigh);

  fireEvent.change(screen.getByRole('textbox', { name: 'Search customers' }), { target: { value: 'an' } });
  expect(screen.getByText(EXPECTED.board.searchCount)).toBeInTheDocument();
  expect(customerNames(container)).toEqual(EXPECTED.board.searchPage1);

  fireEvent.click(screen.getByRole('button', { name: 'Go to page 2' }));
  expect(customerNames(container)).toEqual(EXPECTED.board.searchPage2);
});

/* ------------------------------------------------------ admin kit table */

// Infinite scroll: one observer per sentinel; the test makes it intersect.
const observers = new Set();
class MockIntersectionObserver {
  constructor(callback) {
    this.callback = callback;
  }
  observe() {
    observers.add(this);
  }
  disconnect() {
    observers.delete(this);
  }
  unobserve() {}
}

const bookingIds = () =>
  [...document.querySelectorAll('tr[data-row-index]')].map((tr) => tr.querySelector('td')?.textContent ?? '');

beforeEach(() => {
  observers.clear();
  window.IntersectionObserver = MockIntersectionObserver;
  // A fixed instant: the demo's 1,000 bookings are dated from "now".
  jest.useFakeTimers({
    now: new Date('2026-12-08T04:30:00.000Z'),
    doNotFake: [
      'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate',
      'nextTick', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame',
      'requestIdleCallback', 'cancelIdleCallback', 'performance', 'hrtime',
    ],
  });
  clearSavedViewsCache();
});

afterEach(() => {
  jest.useRealTimers();
  delete window.IntersectionObserver;
});

test('admin kit table: client A–Z, search, then the next page (rows as on v8)', async () => {
  window.history.replaceState(null, '', '/admin/kit/table?sort=client');
  render(<BoardRoot><KitTableDemo /></BoardRoot>);

  expect(await screen.findByText('Showing 50 of 1,000 bookings', {}, { timeout: 3000 })).toBeInTheDocument();
  expect(bookingIds().slice(0, 10)).toEqual(EXPECTED.kit.clientFirst10);

  fireEvent.change(screen.getByRole('searchbox', { name: 'Search bookings' }), { target: { value: 'otter' } });
  await waitFor(() => expect(window.location.search).toContain('search=otter'), { timeout: 3000 });
  expect(
    await screen.findByText(`Showing 50 of ${EXPECTED.kit.searchTotal} bookings`, {}, { timeout: 3000 }),
  ).toBeInTheDocument();
  expect(bookingIds().slice(0, 10)).toEqual(EXPECTED.kit.searchFirst10);

  // Scroll to the bottom: the sentinel asks for page 2.
  await waitFor(() => expect(observers.size).toBe(1));
  act(() => {
    for (const o of observers) o.callback([{ isIntersecting: true }]);
  });
  expect(
    await screen.findByText(`Showing ${EXPECTED.kit.searchTotal} of ${EXPECTED.kit.searchTotal} bookings`, {}, { timeout: 3000 }),
  ).toBeInTheDocument();
  expect(bookingIds().slice(50)).toEqual(EXPECTED.kit.searchPage2);
}, 20000); // renders 1,000 bookings: slow on a busy machine

/* Recorded on @tanstack/react-table 8.21.3 (story 13.7). */
const EXPECTED = {
  board: {
    initial: ['John Clarkson', 'Aspen Lubin', 'Michael Ekstrom', 'Kianna Vaccaro', 'Livia Saris', 'Jaydon Aminoff', 'Maria Lubin', 'Ann Press'],
    // A number column sorts high → low on the first click (TanStack's default).
    priceHighToLow: ['Alfredo Calzoni', 'Cheyenne Herwitz', 'Ruben Torff', 'Leilani Septimus', 'Alena Lipshutz', 'Talan Vaccaro', 'John Clarkson', 'Jaxson Bergson'],
    priceLowToHigh: ['Kianna Vaccaro', 'Jaydon Aminoff', 'Talan Rosser', 'Miracle Herwitz', 'Zaire Workman', 'Roger Botosh', 'Alena Rhiel', 'Livia Saris'],
    // Still price low → high, filtered to names containing "an".
    searchCount: '15 customers',
    searchPage1: ['Kianna Vaccaro', 'Talan Rosser', 'Zaire Workman', 'Cristofer Stanton', 'Corey Workman', 'Hanna Septimus', 'Hanna Baptista', 'Talan Vetrovs'],
    searchPage2: ['Leilani Lipshutz', 'Ann Press', 'Talan Herwitz', 'Leilani Bergson', 'Alena Workman', 'Talan Vaccaro', 'Leilani Septimus'],
  },
  kit: {
    clientFirst10: ['BK-0872', 'BK-0616', 'BK-0191', 'BK-0545', 'BK-0499', 'BK-0896', 'BK-0864', 'BK-0296', 'BK-0237', 'BK-0175'],
    // Client A–Z, filtered to "otter": 61 bookings, 50 then 11.
    searchTotal: '61',
    searchFirst10: ['BK-0057', 'BK-0053', 'BK-0530', 'BK-0903', 'BK-0236', 'BK-0848', 'BK-0573', 'BK-0186', 'BK-0570', 'BK-0440'],
    searchPage2: ['BK-0371', 'BK-0321', 'BK-0181', 'BK-0697', 'BK-0983', 'BK-0130', 'BK-0359', 'BK-0904', 'BK-0970', 'BK-0700', 'BK-0115'],
  },
};
