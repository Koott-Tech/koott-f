/** @jest-environment jsdom */
// Accessibility pass (admin redesign Phase 6): the shell's keyboard path and
// names, aria-sort on AdminTable, focus return when a drawer closes, the
// Undo shortcut and the filter panel's toggle focus.
import { useState } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockPath = '/admin/bookings';
let mockAuth;
jest.mock('next/navigation', () => ({
  usePathname: () => mockPath,
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  useParams: () => ({}),
}));
jest.mock('../../../contexts/AuthContext', () => ({ useAuth: () => mockAuth }));
jest.mock('../../tasks/TaskDock', () => function TaskDock() { return <div data-testid="task-dock" />; });
const mockApi = {
  getNavCounts: jest.fn(),
  getInbox: jest.fn(),
  markInboxSeen: jest.fn(),
  searchAdmin: jest.fn(),
};
jest.mock('../../../lib/api/staff', () => ({ get adminApi() { return mockApi; } }));
// jsdom has no element.animate, which the toast's countdown bar uses.
const mockToast = { success: jest.fn(() => 't1'), error: jest.fn(), dismiss: jest.fn() };
jest.mock('../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));

import AdminShell from '@/components/admin/AdminShell';
import BoardRoot from '@/components/admin/BoardRoot';
import { AdminTable, DetailDrawer, FilterPanel, FormDrawer, textColumn, useUndoable } from '@/components/admin/kit';
import { sortState } from '@/components/admin/kit/AdminTable';
import { isUndoShortcut } from '@/components/admin/kit/useUndoable';
import { renderHook } from '@testing-library/react';

beforeEach(() => {
  mockAuth = {
    user: { id: 1, email: 'admin@koott.test', role: 'admin' },
    isLoading: false,
    isAuthenticated: () => true,
    logout: jest.fn(),
  };
  mockApi.getNavCounts.mockReset().mockResolvedValue({
    success: true,
    data: { tasksOpen: 4, inboxUnread: 3, rescheduleRequests: 0, leadsToCall: null, sessionsToMark: 2 },
  });
  mockApi.getInbox.mockReset().mockResolvedValue({ success: true, data: { items: [] } });
  mockApi.searchAdmin.mockReset().mockResolvedValue({ success: true, data: {} });
  mockToast.success.mockClear();
  mockToast.dismiss.mockClear();
});

/** Every focusable control, in DOM (Tab) order. */
const tabbables = (root = document.body) =>
  [...root.querySelectorAll('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])')]
    .filter((el) => !el.closest('[aria-hidden="true"]'));

describe('shell', () => {
  it('starts with a skip link that moves focus to <main>', () => {
    render(<AdminShell area="admin"><p>bookings page</p></AdminShell>);
    const skip = screen.getByRole('link', { name: 'Skip to main content' });
    expect(tabbables()[0]).toBe(skip);
    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'admin-main');
    expect(main).toHaveAttribute('tabindex', '-1');
    fireEvent.click(skip);
    expect(main).toHaveFocus();
  });

  it('the sidebar toggle controls the sidebar; the active item is aria-current', () => {
    render(<AdminShell area="admin"><p>page</p></AdminShell>);
    const aside = screen.getByRole('complementary', { name: 'Side menu' });
    const toggle = screen.getByRole('button', { name: 'Collapse side menu' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle).toHaveAttribute('aria-controls', aside.id);
    expect(within(aside).getAllByRole('link', { current: 'page' })).toHaveLength(1);
  });

  it('the folded rail names each item, with its count', async () => {
    render(<AdminShell area="admin"><p>page</p></AdminShell>);
    fireEvent.click(screen.getByRole('button', { name: 'Collapse side menu' }));
    const aside = screen.getByRole('complementary', { name: 'Side menu' });
    expect(within(aside).getByRole('link', { name: 'Bookings', current: 'page' })).toBeInTheDocument();
    await waitFor(() => expect(mockApi.getNavCounts).toHaveBeenCalled());
    for (const link of within(aside).getAllByRole('link')) {
      expect(link).toHaveAccessibleName();
    }
  });

  it('every button and link in the shell has a name; icons are hidden', () => {
    const { container } = render(<AdminShell area="admin"><p>page</p></AdminShell>);
    for (const el of container.querySelectorAll('button, a[href]')) {
      expect(el).toHaveAccessibleName();
    }
    for (const svg of container.querySelectorAll('svg')) {
      expect(svg.closest('[aria-hidden="true"]')).not.toBeNull();
    }
  });

  it('search and More say they open a dialog; More reports its state', async () => {
    render(<AdminShell area="admin"><p>page</p></AdminShell>);
    const tabs = screen.getByRole('navigation', { name: 'Tabs' });
    const more = within(tabs).getByRole('button', { name: 'More' });
    expect(more).toHaveAttribute('aria-haspopup', 'dialog');
    expect(more).toHaveAttribute('aria-expanded', 'false');
    for (const search of screen.getAllByRole('button', { name: 'Search' })) {
      expect(search).toHaveAttribute('aria-haspopup', 'dialog');
    }
    fireEvent.click(more);
    expect(await screen.findByRole('dialog', { name: 'Menu' })).toBeInTheDocument();
    expect(more).toHaveAttribute('aria-expanded', 'true');
  });
});

describe('AdminTable', () => {
  const list = {
    rows: [{ id: 'a', name: 'Asha', created: '1 Dec' }], total: 1, isLoading: false, isLoadingMore: false,
    error: null, hasMore: false, loadMore: jest.fn(), reload: jest.fn(), setRows: jest.fn(),
  };

  it('marks the sorted column with aria-sort, and no other', () => {
    const { rerender } = render(
      <BoardRoot>
        <AdminTable
          aria-label="Bookings"
          list={list}
          columns={[textColumn('name', 'Name'), textColumn('created', 'Booked at')]}
          sort={{ id: 'created', direction: 'desc' }}
          rowActions={() => [{ id: 'x', label: 'Cancel' }]}
          rowLabel={(r) => r.name}
        />
      </BoardRoot>,
    );
    expect(screen.getByRole('columnheader', { name: 'Booked at' })).toHaveAttribute('aria-sort', 'descending');
    expect(screen.getByRole('columnheader', { name: 'Name' })).not.toHaveAttribute('aria-sort');
    rerender(
      <BoardRoot>
        <AdminTable
          aria-label="Bookings"
          list={list}
          columns={[textColumn('name', 'Name'), textColumn('created', 'Booked at')]}
          sort={{ id: 'name', direction: 'asc' }}
        />
      </BoardRoot>,
    );
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'ascending');
  });

  it('names its icon-only buttons and announces the count politely', () => {
    render(
      <BoardRoot>
        <AdminTable
          aria-label="Bookings"
          list={list}
          columns={[textColumn('name', 'Name')]}
          rowActions={() => [{ id: 'x', label: 'Cancel' }]}
          rowLabel={(r) => r.name}
          noun="bookings"
        />
      </BoardRoot>,
    );
    expect(screen.getByRole('button', { name: 'More actions for Asha' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Keyboard shortcuts' })).toHaveAttribute('aria-haspopup', 'dialog');
    expect(screen.getByText('Showing 1 of 1 bookings')).toHaveAttribute('aria-live', 'polite');
  });

  it('sortState maps directions and ignores other columns', () => {
    expect(sortState({ id: 'a', direction: 'asc' }, 'a')).toBe('ascending');
    expect(sortState({ id: 'a', direction: 'descending' }, 'a')).toBe('descending');
    expect(sortState({ id: 'a', direction: 'desc' }, 'b')).toBeUndefined();
    expect(sortState(undefined, 'a')).toBeUndefined();
  });
});

describe('drawers', () => {
  function Page({ Drawer = 'detail' }) {
    const [open, setOpen] = useState(false);
    const [showTrigger, setShowTrigger] = useState(true);
    const close = () => setOpen(false);
    return (
      <BoardRoot>
        <main id="admin-main" tabIndex={-1}>
          {showTrigger ? <button type="button" onClick={() => setOpen(true)}>Open record</button> : null}
          <button type="button" onClick={() => { setShowTrigger(false); setOpen(true); }}>Open and drop the trigger</button>
        </main>
        {Drawer === 'detail' ? (
          <DetailDrawer isOpen={open} onClose={close} title="Asha Menon" />
        ) : (
          <FormDrawer isOpen={open} onClose={close} title="New lead" initialValues={{}} onSubmit={() => {}} />
        )}
      </BoardRoot>
    );
  }

  it.each(['detail', 'form'])('a %s drawer is a named dialog; Escape closes and focus returns to the trigger', async (kind) => {
    render(<Page Drawer={kind} />);
    const trigger = screen.getByRole('button', { name: 'Open record' });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = await screen.findByRole('dialog', { name: kind === 'detail' ? 'Asha Menon' : 'New lead' });
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('with no trigger to go back to, focus goes to <main>', async () => {
    jest.useFakeTimers();
    try {
      render(<Page />);
      const opener = screen.getByRole('button', { name: 'Open and drop the trigger' });
      opener.focus();
      fireEvent.click(opener);
      const dialog = await screen.findByRole('dialog', { name: 'Asha Menon' });
      // The opener is gone too (a ⋮ menu item, a link from another page).
      opener.remove();
      fireEvent.keyDown(dialog, { key: 'Escape' });
      // The exit, then the check a little after the dialog has gone.
      await act(async () => { jest.advanceTimersByTime(1000); });
      await act(async () => { jest.advanceTimersByTime(1000); });
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByRole('main')).toHaveFocus();
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('Undo shortcut', () => {
  it('⌘Z / Ctrl+Z runs the newest open Undo and closes its toast; typing fields keep theirs', async () => {
    const inverse = jest.fn().mockResolvedValue();
    const { result } = renderHook(() => useUndoable(jest.fn().mockResolvedValue('prev'), inverse, { message: 'Saved' }));
    await act(async () => { await result.current('x'); });

    const input = document.createElement('input');
    document.body.appendChild(input);
    fireEvent.keyDown(input, { key: 'z', ctrlKey: true });
    expect(inverse).not.toHaveBeenCalled();

    await act(async () => { fireEvent.keyDown(document.body, { key: 'z', metaKey: true }); });
    expect(inverse).toHaveBeenCalledWith('prev', 'x');
    expect(mockToast.dismiss).toHaveBeenCalledWith('t1');

    // Only once: the window is closed now.
    await act(async () => { fireEvent.keyDown(document.body, { key: 'z', metaKey: true }); });
    expect(inverse).toHaveBeenCalledTimes(1);
    input.remove();
  });

  it('isUndoShortcut wants ⌘ or Ctrl with Z, no Shift or Alt', () => {
    const body = document.body;
    expect(isUndoShortcut({ key: 'z', ctrlKey: true, target: body })).toBe(true);
    expect(isUndoShortcut({ key: 'Z', metaKey: true, target: body })).toBe(true);
    expect(isUndoShortcut({ key: 'z', metaKey: true, shiftKey: true, target: body })).toBe(false);
    expect(isUndoShortcut({ key: 'z', target: body })).toBe(false);
  });
});

describe('FilterPanel', () => {
  it('focus follows Hide filters to Show filters and back', () => {
    const filters = { activeCount: 0, filters: {}, setFilter: jest.fn(), reset: jest.fn() };
    render(
      <BoardRoot>
        <FilterPanel config={[]} filters={filters} />
      </BoardRoot>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Hide filters' }));
    expect(screen.getByRole('button', { name: 'Show filters' })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Show filters' }));
    expect(screen.getByRole('button', { name: 'Hide filters' })).toHaveFocus();
  });
});
