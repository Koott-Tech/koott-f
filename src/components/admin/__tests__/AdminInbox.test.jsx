/** @jest-environment jsdom */
import { useRef, useState } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';

const push = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const mockApi = { getInbox: jest.fn(), markInboxSeen: jest.fn() };
jest.mock('../../../lib/backendApi', () => ({ get adminApi() { return mockApi; } }));

import BoardRoot from '@/components/admin/BoardRoot';
import AdminInbox from '@/components/admin/AdminInbox';
import { relativeTime } from '@/lib/admin/inbox';

const NOW = new Date('2026-12-07T10:00:00Z').getTime();
const ITEMS = [
  {
    key: 'safety:11111111-1111-1111-1111-111111111111', type: 'safety', title: 'Safety alert for Asha',
    subtitle: 'Flagged in session notes', createdAt: new Date(NOW - 5 * 60_000).toISOString(),
    href: '/admin/safety?open=11111111-1111-1111-1111-111111111111', seen: false,
  },
  {
    key: 'lead:22222222-2222-2222-2222-222222222222', type: 'lead', title: 'New lead: Ravi',
    subtitle: 'Website', createdAt: new Date(NOW - 3 * 3_600_000).toISOString(),
    href: '/admin/leads?open=22222222-2222-2222-2222-222222222222', seen: false,
  },
  {
    key: 'refund:33333333-3333-3333-3333-333333333333', type: 'refund', title: 'Refund request',
    subtitle: 'Meera, ₹1,500', createdAt: new Date(NOW - 2 * 86_400_000).toISOString(),
    href: '/admin/bookings?refund=33333333-3333-3333-3333-333333333333', seen: true,
  },
];

function Harness({ onSeen = jest.fn() }) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  return (
    <BoardRoot>
      <button type="button" ref={ref} onClick={() => setOpen(true)}>bell</button>
      <AdminInbox isOpen={open} onOpenChange={setOpen} triggerRef={ref} onSeen={onSeen} />
    </BoardRoot>
  );
}

const openInbox = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'bell' }));
  return screen.findByRole('list', { name: 'Inbox items' });
};

beforeEach(() => {
  push.mockClear();
  mockApi.getInbox.mockReset().mockResolvedValue({ success: true, data: { items: ITEMS } });
  mockApi.markInboxSeen.mockReset().mockResolvedValue({ success: true, data: { marked: 1 } });
});

describe('relativeTime', () => {
  it('reads as minutes, hours, days and then a date', () => {
    expect(relativeTime(new Date(NOW - 20_000).toISOString(), NOW)).toBe('now');
    expect(relativeTime(ITEMS[0].createdAt, NOW)).toBe('5m');
    expect(relativeTime(ITEMS[1].createdAt, NOW)).toBe('3h');
    expect(relativeTime(ITEMS[2].createdAt, NOW)).toBe('2d');
    expect(relativeTime(new Date(NOW - 10 * 86_400_000).toISOString(), NOW)).toMatch(/27 Nov/);
    expect(relativeTime('not a date', NOW)).toBe('');
  });
});

describe('AdminInbox', () => {
  it('loads when opened (not before) and shows unread rows', async () => {
    render(<Harness />);
    expect(mockApi.getInbox).not.toHaveBeenCalled();
    const list = await openInbox();
    expect(mockApi.getInbox).toHaveBeenCalledTimes(1);
    expect(within(list).getAllByRole('button')).toHaveLength(3);
    expect(screen.getByText('2 unread')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Unread\. Safety alert: Safety alert for Asha/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Refund request: Refund request' })).not.toHaveAttribute('data-unread');
  });

  it('marks an item seen, refreshes the counts and opens its page', async () => {
    const onSeen = jest.fn();
    render(<Harness onSeen={onSeen} />);
    await openInbox();
    fireEvent.click(screen.getByRole('button', { name: /Safety alert for Asha/ }));
    expect(mockApi.markInboxSeen).toHaveBeenCalledWith({ keys: [ITEMS[0].key] });
    expect(push).toHaveBeenCalledWith(ITEMS[0].href);
    await waitFor(() => expect(onSeen).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole('list', { name: 'Inbox items' })).not.toBeInTheDocument());
  });

  it('opens a seen item without writing anything', async () => {
    render(<Harness />);
    await openInbox();
    fireEvent.click(screen.getByRole('button', { name: /Refund request: Refund request/ }));
    expect(mockApi.markInboxSeen).not.toHaveBeenCalled();
    expect(push).toHaveBeenCalledWith(ITEMS[2].href);
  });

  it('marks all read', async () => {
    const onSeen = jest.fn();
    render(<Harness onSeen={onSeen} />);
    await openInbox();
    fireEvent.click(screen.getByRole('button', { name: 'Mark all read' }));
    expect(mockApi.markInboxSeen).toHaveBeenCalledWith({ all: true });
    expect(screen.getByText('No unread items')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mark all read' })).toBeDisabled();
    await waitFor(() => expect(onSeen).toHaveBeenCalled());
  });

  it('keeps read state locally on 503 and stops posting', async () => {
    const unavailable = Object.assign(new Error('The inbox read state is not set up yet.'), { status: 503 });
    mockApi.markInboxSeen.mockRejectedValue(unavailable);
    const onSeen = jest.fn();
    render(<Harness onSeen={onSeen} />);
    await openInbox();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Safety alert for Asha/ }));
    });
    expect(push).toHaveBeenCalledWith(ITEMS[0].href);
    expect(onSeen).not.toHaveBeenCalled();

    // Reopened within 30 s: no reload, and the item stays read.
    fireEvent.click(screen.getByRole('button', { name: 'bell' }));
    await screen.findByRole('list', { name: 'Inbox items' });
    expect(mockApi.getInbox).toHaveBeenCalledTimes(1);
    expect(screen.getByText('1 unread')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    // After a 503 nothing more is sent this session.
    fireEvent.click(screen.getByRole('button', { name: 'Mark all read' }));
    expect(mockApi.markInboxSeen).toHaveBeenCalledTimes(1);
    expect(screen.getByText('No unread items')).toBeInTheDocument();
  });

  it('shows the empty state', async () => {
    mockApi.getInbox.mockResolvedValue({ success: true, data: { items: [] } });
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'bell' }));
    expect(await screen.findByText('You’re all caught up.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mark all read' })).toBeDisabled();
  });

  it('shows an error with a retry', async () => {
    mockApi.getInbox.mockRejectedValueOnce(new Error('Too many requests'));
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'bell' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Couldn’t load the inbox.');
    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('list', { name: 'Inbox items' })).toBeInTheDocument();
    expect(mockApi.getInbox).toHaveBeenCalledTimes(2);
  });
});
