/** @jest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { EmptyState, SkeletonRows, StatCard, UpdatedAgo, agoLabel } from '@/components/admin/kit';

test('StatCard shows value, change direction and sparkline', () => {
  render(<StatCard label="Bookings" value="128" change={-12.5} series={[3, 5, 4, 8]} />);
  expect(screen.getByText('128')).toBeInTheDocument();
  expect(screen.getByText('−12.5%').closest('[data-direction]')).toHaveAttribute('data-direction', 'down');
  expect(screen.getByTestId('sparkline')).toBeInTheDocument();
});

test('EmptyState calls its action', () => {
  const onAction = jest.fn();
  render(<EmptyState message="No bookings yet." actionLabel="Add booking" onAction={onAction} />);
  fireEvent.click(screen.getByRole('button', { name: 'Add booking' }));
  expect(onAction).toHaveBeenCalled();
});

test('SkeletonRows renders rows × columns', () => {
  const { container } = render(<table><tbody><SkeletonRows columns={3} rows={2} /></tbody></table>);
  expect(container.querySelectorAll('tr')).toHaveLength(2);
  expect(container.querySelectorAll('td')).toHaveLength(6);
});

describe('UpdatedAgo', () => {
  test('agoLabel: just now, minutes, hours', () => {
    const t = 1_000_000_000;
    expect(agoLabel(t, t + 10_000)).toBe('just now');
    expect(agoLabel(t, t + 5 * 60_000)).toBe('5 min ago');
    expect(agoLabel(t, t + 125 * 60_000)).toBe('2 h ago');
  });
  test('shows nothing before the first load, then the age and a Refresh button', () => {
    const reload = jest.fn();
    const { rerender } = render(<UpdatedAgo list={{ loadedAt: null, reload, isLoading: true }} />);
    expect(screen.queryByRole('button', { name: 'Refresh' })).toBeNull();
    rerender(<UpdatedAgo list={{ loadedAt: Date.now(), reload, isLoading: false }} />);
    expect(screen.getByText('Updated just now')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
