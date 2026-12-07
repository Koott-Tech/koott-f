/** @jest-environment jsdom */
import { createRef } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';

// jsdom has no element.animate, which the toast's countdown bar uses.
const mockToast = { success: jest.fn(), error: jest.fn() };
jest.mock('../../../board/base/toast/toast.tsx', () => ({ get toast() { return mockToast; }, Toaster: () => null }));

import BoardRoot from '@/components/admin/BoardRoot';
import { AdminTable, selectColumn, shortcutFromEvent, textColumn, withCsvFormat } from '@/components/admin/kit';

const ROWS = [
  { id: 'a', name: 'Asha' },
  { id: 'b', name: 'Bala' },
  { id: 'c', name: 'Chitra' },
];

function listOf(rows, extra = {}) {
  return {
    rows, total: 42, isLoading: false, isLoadingMore: false, error: null, hasMore: true,
    loadMore: jest.fn(), reload: jest.fn(), setRows: jest.fn(), ...extra,
  };
}

function setup(props = {}) {
  const onRowClick = jest.fn();
  const searchRef = createRef();
  const utils = render(
    <BoardRoot>
      <input aria-label="Search" ref={searchRef} />
      <AdminTable
        aria-label="Clients"
        list={listOf(ROWS)}
        columns={[textColumn('name', 'Name')]}
        rowLabel={(r) => r.name}
        onRowClick={onRowClick}
        searchRef={searchRef}
        noun="clients"
        {...props}
      />
    </BoardRoot>,
  );
  const rows = () => within(screen.getByRole('table', { name: 'Clients' })).getAllByRole('row').slice(1);
  return { ...utils, onRowClick, rows, searchRef };
}

const press = (key, target = document.body, init = {}) => fireEvent.keyDown(target, { key, ...init });

test('renders the rows and the "Showing n of total" footer', () => {
  const { rows } = setup();
  expect(rows()).toHaveLength(3);
  expect(screen.getByText('Showing 3 of 42 clients')).toBeInTheDocument();
});

test('j / k move the active row, Enter opens it', () => {
  const { rows, onRowClick } = setup();
  press('j');
  expect(rows()[0]).toHaveAttribute('data-active');
  expect(rows()[0]).toHaveFocus();
  press('j', document.activeElement);
  press('j', document.activeElement);
  press('j', document.activeElement); // stays on the last row
  expect(rows()[2]).toHaveAttribute('data-active');
  press('k', document.activeElement);
  expect(rows()[1]).toHaveAttribute('data-active');
  press('Enter', document.activeElement);
  expect(onRowClick).toHaveBeenCalledWith(ROWS[1]);
});

test('a row click opens it; clicks on its controls do not', () => {
  const onAction = jest.fn();
  const { rows, onRowClick } = setup({ primaryAction: (r) => ({ label: `Mark ${r.name}`, onAction }) });
  fireEvent.click(within(rows()[0]).getByText('Asha'));
  expect(onRowClick).toHaveBeenCalledWith(ROWS[0]);
  fireEvent.click(screen.getByRole('button', { name: 'Mark Bala' }));
  expect(onAction).toHaveBeenCalledWith(ROWS[1]);
  expect(onRowClick).toHaveBeenCalledTimes(1);
});

test('/ focuses the search and ? opens the shortcuts dialog', () => {
  const { searchRef } = setup();
  press('/');
  expect(searchRef.current).toHaveFocus();
  act(() => { searchRef.current.blur(); });
  press('?', document.body, { shiftKey: true });
  expect(screen.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeInTheDocument();
});

test('keys typed in an input are left alone', () => {
  const { rows, searchRef, onRowClick } = setup();
  act(() => { searchRef.current.focus(); });
  press('j', searchRef.current);
  press('Enter', searchRef.current);
  press('?', searchRef.current, { shiftKey: true });
  expect(rows()[0]).not.toHaveAttribute('data-active');
  expect(onRowClick).not.toHaveBeenCalled();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('shortcutFromEvent ignores typing, modifiers, menus and open modals', () => {
  const input = document.createElement('input');
  const editable = document.createElement('div');
  editable.setAttribute('contenteditable', 'true');
  const select = document.createElement('select');
  const button = document.createElement('button');
  const menu = document.createElement('div');
  menu.setAttribute('role', 'menu');
  const inMenu = document.createElement('span');
  menu.appendChild(inMenu);
  document.body.append(input, editable, select, button, menu);

  const ev = (key, target, extra = {}) => ({ key, target, ...extra });
  expect(shortcutFromEvent(ev('j', document.body))).toBe('next');
  expect(shortcutFromEvent(ev('k', button))).toBe('prev');
  expect(shortcutFromEvent(ev('?', document.body, { shiftKey: true }))).toBe('help');
  expect(shortcutFromEvent(ev('j', input))).toBeNull();
  expect(shortcutFromEvent(ev('j', editable))).toBeNull();
  expect(shortcutFromEvent(ev('e', select))).toBeNull();
  expect(shortcutFromEvent(ev('j', inMenu))).toBeNull();
  expect(shortcutFromEvent(ev('j', document.body, { metaKey: true }))).toBeNull();
  expect(shortcutFromEvent(ev('Enter', button))).toBeNull();
  expect(shortcutFromEvent(ev('Enter', document.body))).toBe('open');

  const modal = document.createElement('div');
  modal.setAttribute('aria-modal', 'true');
  document.body.appendChild(modal);
  expect(shortcutFromEvent(ev('j', document.body))).toBeNull();
  document.body.innerHTML = '';
});

test('the search slot comes first and takes the full row on phones', () => {
  setup({ search: <input aria-label="Search clients" />, toolbar: <button type="button">Filters</button> });
  const box = screen.getByRole('textbox', { name: 'Search clients' }).parentElement;
  expect(box).toHaveClass('w-full', 'sm:w-72');
  const filters = screen.getByRole('button', { name: 'Filters' });
  expect(box.compareDocumentPosition(filters) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(filters.parentElement).not.toBe(box);
});

test('loading shows skeleton rows; an empty list shows the empty state', () => {
  const { rerender } = render(
    <BoardRoot>
      <AdminTable aria-label="Clients" list={listOf([], { isLoading: true, total: null })} columns={[textColumn('name', 'Name')]} />
    </BoardRoot>,
  );
  expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
  expect(screen.getByText('Loading…')).toBeInTheDocument();
  rerender(
    <BoardRoot>
      <AdminTable aria-label="Clients" list={listOf([], { total: 0, hasMore: false })} columns={[textColumn('name', 'Name')]}
        emptyMessage="No clients match these filters." />
    </BoardRoot>,
  );
  expect(screen.getByText('No clients match these filters.')).toBeInTheDocument();
});

test('withCsvFormat adds format=csv once', () => {
  expect(withCsvFormat('/admin/users?role=client')).toBe('/admin/users?role=client&format=csv');
  expect(withCsvFormat('/admin/users?format=csv')).toBe('/admin/users?format=csv');
});

describe('inline edit', () => {
  const STATUS = [{ id: 'open', label: 'Open' }, { id: 'closed', label: 'Closed' }];

  function Harness({ onChange }) {
    const [rows, setRows] = require('react').useState([{ id: 'a', name: 'Asha', status: 'open' }]);
    return (
      <BoardRoot>
        <AdminTable
          aria-label="Clients"
          list={listOf(rows, { setRows })}
          columns={[textColumn('name', 'Name'), selectColumn({ key: 'status', header: 'Status', options: STATUS, onChange })]}
          rowLabel={(r) => r.name}
        />
      </BoardRoot>
    );
  }

  test('e focuses the active row\'s edit cell; a pick applies at once and rolls back on error', async () => {
    let fail;
    const onChange = jest.fn(() => new Promise((_, reject) => { fail = reject; }));
    render(<Harness onChange={onChange} />);
    press('e');
    const trigger = screen.getByRole('button', { name: /Status for Asha/ });
    expect(trigger).toHaveFocus();

    fireEvent.click(trigger);
    fireEvent.click(await screen.findByRole('option', { name: 'Closed' }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ id: 'a', status: 'open' }), 'closed', 'open');
    expect(screen.getByRole('button', { name: /Status for Asha/ })).toHaveTextContent('Closed');

    await act(async () => { fail(new Error('nope')); });
    expect(screen.getByRole('button', { name: /Status for Asha/ })).toHaveTextContent('Open');
    expect(mockToast.error).toHaveBeenCalled();
  });

  test('a successful pick shows an Undo toast; Undo puts the old value back', async () => {
    const onChange = jest.fn().mockResolvedValue({ ok: true });
    render(<Harness onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /Status for Asha/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'Closed' }));
    await act(async () => {});
    const [title, opts] = mockToast.success.mock.calls.at(-1);
    expect(title).toBe('Status: Closed');
    await act(async () => { await opts.actions[0].onClick(); });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'a' }), 'open', 'closed');
    expect(screen.getByRole('button', { name: /Status for Asha/ })).toHaveTextContent('Open');
  });
});
