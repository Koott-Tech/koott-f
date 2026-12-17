/** @jest-environment jsdom */
import { act, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

// Story 5.1: My sessions' failed read is StateBlock's error with Try again (it said
// "Please refresh to try again"), never the empty "No session booked yet.".

jest.mock('next/font/google', () => ({ Gochi_Hand: () => ({ className: 'hand' }) }));
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }) }));
const api = { getSessions: jest.fn(), getRefunds: jest.fn() };
jest.mock('../../../../lib/api/client', () => ({ clientApi: new Proxy({}, { get: (_, k) => (...a) => api[k](...a) }) }));

import MySessions from '@/components/features/account/MySessions';

test('a failed sessions read: the error block on both tabs, not "No session booked yet"; Try again reads again', async () => {
  api.getSessions.mockRejectedValueOnce(Object.assign(new Error('down'), { status: 500 })).mockResolvedValueOnce({ data: { sessions: [] } });
  api.getRefunds.mockResolvedValue({ data: { refunds: [] } });
  await act(async () => { render(<MySessions />); });
  expect(screen.getByRole('alert')).toHaveTextContent("We couldn't load this. Try again, or chat with us.");
  expect(screen.queryByText('No session booked yet.')).not.toBeInTheDocument();
  expect(screen.queryByText(/Please refresh/)).not.toBeInTheDocument();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Try again' })); });
  expect(api.getSessions).toHaveBeenCalledTimes(2);
  expect(screen.getByText('No session booked yet.')).toBeInTheDocument();
});

test('a failed refunds read alone stays quiet (the banner is an extra)', async () => {
  api.getSessions.mockResolvedValue({ data: { sessions: [] } });
  api.getRefunds.mockRejectedValue(new Error('down'));
  await act(async () => { render(<MySessions />); });
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText('No session booked yet.')).toBeInTheDocument();
});
