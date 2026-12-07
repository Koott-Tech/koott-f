/** @jest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import BoardRoot from '@/components/admin/BoardRoot';
import { DetailDrawer } from '@/components/admin/kit';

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
