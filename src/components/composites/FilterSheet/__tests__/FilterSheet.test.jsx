/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { sheetManager } from '@/components/primitives/Sheet';
import { FilterSheet } from '..';

// Story 3.15 (F3): the staged sheet. Ticks change the draft only; Clear All
// clears the draft only; Apply applies and closes; any other close drops it.

afterEach(() => sheetManager.closeAll());

const PANES = [
  { id: 'expertise', label: 'Expertise', options: [{ value: 'anxiety-disorders', label: 'Anxiety disorders' }, { value: 'depression', label: 'Depression' }] },
  { id: 'language', label: 'Languages', options: [{ value: 'Malayalam', label: 'Malayalam' }, { value: 'Hindi', label: 'Hindi' }] },
  { id: 'price', label: 'Price', options: 'abcdefgh'.split('').map((v) => ({ value: v, label: `Band ${v}` })) },
];

function Harness({ initial = {}, openOn = null, onApply = () => {}, searchPlaceholder }) {
  const [open, setOpen] = useState(false);
  const [applied, setApplied] = useState(initial);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Open filters</button>
      <output data-testid="applied">{JSON.stringify(applied)}</output>
      <FilterSheet
        isOpen={open}
        onOpenChange={setOpen}
        panes={PANES}
        applied={applied}
        openOn={openOn}
        onApply={(next, changed) => { setApplied(next); onApply(next, changed); }}
        searchPlaceholder={searchPlaceholder}
      />
    </>
  );
}

const open = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Open filters' }));
  return screen.findByRole('dialog', { name: 'Filters' });
};

describe('FilterSheet', () => {
  test('opens on the first pane; nothing ticked: Clear All and Apply are off', async () => {
    render(<Harness />);
    const dialog = await open();
    expect(within(dialog).getByRole('tab', { name: 'Expertise' })).toHaveAttribute('aria-selected', 'true');
    expect(within(dialog).getByRole('button', { name: 'Clear All' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Apply Filter' })).toBeDisabled();
  });

  test('ticking changes the draft only; Apply applies the draft, reports the changed panes and closes', async () => {
    const onApply = jest.fn();
    render(<Harness onApply={onApply} />);
    const dialog = await open();
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Depression' }));
    expect(screen.getByTestId('applied')).toHaveTextContent('{}');
    expect(within(dialog).getByRole('button', { name: 'Clear All' })).toBeEnabled();
    await userEvent.click(within(dialog).getByRole('tab', { name: 'Languages' }));
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Hindi' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Apply Filter' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(onApply).toHaveBeenCalledWith({ expertise: ['depression'], language: ['Hindi'] }, ['expertise', 'language']);
  });

  test('closing any other way drops the draft', async () => {
    render(<Harness initial={{ language: ['Malayalam'] }} />);
    let dialog = await open();
    // "Filters" opens on the first pane with an applied value.
    expect(within(dialog).getByRole('tab', { name: 'Languages' })).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Hindi' }));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByTestId('applied')).toHaveTextContent('{"language":["Malayalam"]}');
    dialog = await open();
    expect(within(dialog).getByRole('checkbox', { name: 'Hindi' })).not.toBeChecked();
    expect(within(dialog).getByRole('checkbox', { name: 'Malayalam' })).toBeChecked();
  });

  test('Clear All clears the draft without applying or closing; Apply then clears what was applied', async () => {
    const onApply = jest.fn();
    render(<Harness initial={{ expertise: ['depression'] }} onApply={onApply} />);
    const dialog = await open();
    expect(within(dialog).getByRole('button', { name: 'Apply Filter' })).toBeDisabled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Clear All' }));
    expect(screen.getByRole('dialog', { name: 'Filters' })).toBeInTheDocument();
    expect(onApply).not.toHaveBeenCalled();
    expect(within(dialog).getByRole('checkbox', { name: 'Depression' })).not.toBeChecked();
    expect(within(dialog).getByRole('button', { name: 'Clear All' })).toBeDisabled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Apply Filter' }));
    expect(onApply).toHaveBeenCalledWith({}, ['expertise']);
  });

  test('a chip opens its own pane; a long pane has its own search', async () => {
    render(<Harness openOn="price" />);
    const dialog = await open();
    expect(within(dialog).getByRole('tab', { name: 'Price' })).toHaveAttribute('aria-selected', 'true');
    await userEvent.type(within(dialog).getByRole('searchbox', { name: 'Search price' }), 'band c');
    expect(within(dialog).getAllByRole('checkbox').map((c) => c.closest('label').textContent)).toEqual(['Band c']);
  });

  test('arrow keys move along the rail', async () => {
    render(<Harness />);
    const dialog = await open();
    within(dialog).getByRole('tab', { name: 'Expertise' }).focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(within(dialog).getByRole('tab', { name: 'Languages' })).toHaveAttribute('aria-selected', 'true');
    expect(within(dialog).getByRole('tab', { name: 'Languages' })).toHaveFocus();
  });

  // Story 4.1: the listing's pane search shows Figma's placeholder; its name stays the pane's.
  test('searchPlaceholder changes the visible placeholder only; no match says so', async () => {
    render(<Harness openOn="price" searchPlaceholder="Search for therapists" />);
    const dialog = await open();
    const box = within(dialog).getByRole('searchbox', { name: 'Search price' });
    expect(box).toHaveAttribute('placeholder', 'Search for therapists');
    await userEvent.type(box, 'zzz');
    expect(within(dialog).queryAllByRole('checkbox')).toHaveLength(0);
    expect(within(dialog).getByText('Nothing matches “zzz”.')).toBeInTheDocument();
  });
});

