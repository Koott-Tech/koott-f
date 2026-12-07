/** @jest-environment jsdom */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import BoardRoot from '@/components/admin/BoardRoot';
import { useRef } from 'react';
import { DetailDrawer, useKeepDrawerFocus } from '@/components/admin/kit';

test('names the dialog, shows chips, actions and sections; Escape closes', () => {
  const onClose = jest.fn();
  const onPress = jest.fn();
  render(
    <BoardRoot>
      <DetailDrawer
        isOpen
        onClose={onClose}
        title="Asha Menon"
        subtitle="Individual · 3 Dec 10:00"
        chips={[{ label: 'Upcoming', color: 'blue' }]}
        primaryAction={{ label: 'Mark complete', onPress }}
        sections={[{ id: 'details', title: 'Details', content: <p>Room 2</p> }]}
      />
    </BoardRoot>,
  );
  const dialog = screen.getByRole('dialog', { name: 'Asha Menon' });
  expect(dialog).toHaveAccessibleDescription('Individual · 3 Dec 10:00');
  expect(screen.getByText('Upcoming')).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Details' })).toHaveTextContent('Room 2');
  fireEvent.click(screen.getByRole('button', { name: 'Mark complete' }));
  expect(onPress).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(dialog, { key: 'Escape' });
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('loading shows a skeleton and hides actions; an error offers Retry', () => {
  const onRetry = jest.fn();
  const { rerender } = render(
    <BoardRoot>
      <DetailDrawer isOpen onClose={() => {}} isLoading primaryAction={{ label: 'Mark complete' }} />
    </BoardRoot>,
  );
  expect(screen.getByRole('dialog', { name: 'Loading…' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Mark complete' })).not.toBeInTheDocument();
  rerender(
    <BoardRoot>
      <DetailDrawer isOpen onClose={() => {}} title="Booking" error="Not found" onRetry={onRetry} />
    </BoardRoot>,
  );
  expect(screen.getByRole('alert')).toHaveTextContent('Not found');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(onRetry).toHaveBeenCalledTimes(1);
});

test('focus goes back to the drawer when the focused ⋮ menu disappears', async () => {
  const menuActions = [{ id: 'cancel', label: 'Cancel + refund', onPress: () => {} }];
  const onClose = jest.fn();
  const view = (actions) => (
    <BoardRoot>
      <DetailDrawer isOpen onClose={onClose} title="Asha Menon" menuActions={actions} />
    </BoardRoot>
  );
  const { rerender } = render(view(menuActions));
  const dialog = screen.getByRole('dialog', { name: 'Asha Menon' });
  const trigger = screen.getByRole('button', { name: 'More actions' });
  act(() => trigger.focus());
  expect(trigger).toHaveFocus();

  rerender(view([]));
  expect(screen.queryByRole('button', { name: 'More actions' })).not.toBeInTheDocument();
  await waitFor(() => expect(dialog).toHaveFocus());
  fireEvent.keyDown(document.activeElement, { key: 'Escape' });
  expect(onClose).toHaveBeenCalledTimes(1);
});

function Plain({ isOpen = true }) {
  const ref = useRef(null);
  useKeepDrawerFocus(isOpen, ref);
  return (
    <div role="dialog" tabIndex={-1} aria-label="Plain">
      <span ref={ref} hidden />
    </div>
  );
}

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

test('useKeepDrawerFocus leaves focus alone while another dialog is on top', async () => {
  render(<Plain />);
  const other = document.createElement('div');
  other.setAttribute('role', 'alertdialog');
  document.body.appendChild(other);
  await nextFrame();
  expect(document.activeElement).toBe(document.body);
  other.remove();
  await waitFor(() => expect(screen.getByRole('dialog', { name: 'Plain' })).toHaveFocus());
});

test('useKeepDrawerFocus does nothing while closed or when focus is elsewhere', async () => {
  const { rerender } = render(
    <>
      <Plain isOpen={false} />
      <button type="button">Elsewhere</button>
    </>,
  );
  document.body.appendChild(document.createElement('p'));
  await nextFrame();
  expect(document.activeElement).toBe(document.body);
  rerender(
    <>
      <Plain />
      <button type="button">Elsewhere</button>
    </>,
  );
  screen.getByRole('button', { name: 'Elsewhere' }).focus();
  document.body.appendChild(document.createElement('p'));
  await nextFrame();
  expect(screen.getByRole('button', { name: 'Elsewhere' })).toHaveFocus();
});

test('stays named, without a React Aria warning, when the title arrives after loading', () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    const { rerender } = render(
      <BoardRoot>
        <DetailDrawer isOpen onClose={() => {}} isLoading aria-label="Booking" />
      </BoardRoot>,
    );
    expect(screen.getByRole('dialog', { name: 'Booking' })).toBeInTheDocument();
    rerender(
      <BoardRoot>
        <DetailDrawer isOpen onClose={() => {}} title="Asha Menon" aria-label="Booking" />
      </BoardRoot>,
    );
    expect(screen.getByRole('dialog', { name: 'Asha Menon' })).toBeInTheDocument();
    const dialogWarnings = warn.mock.calls.filter(([msg]) => /dialog/i.test(String(msg)));
    expect(dialogWarnings).toEqual([]);
  } finally {
    warn.mockRestore();
  }
});

test('useKeepDrawerFocus: a dialog underneath (a detail drawer under a form drawer) doesn’t stop it', async () => {
  const under = document.createElement('div');
  under.setAttribute('role', 'dialog');
  document.body.prepend(under);
  try {
    render(<Plain />);
    document.body.appendChild(document.createElement('p'));
    await waitFor(() => expect(screen.getByRole('dialog', { name: 'Plain' })).toHaveFocus());
  } finally {
    under.remove();
  }
});
