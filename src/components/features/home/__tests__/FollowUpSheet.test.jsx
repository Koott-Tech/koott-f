/** @jest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import FollowUpSheet from '@/components/features/home/FollowUpSheet';

const tz = 'Asia/Kolkata';
// 11:30 IST, Mon 30 Nov 2026
const now = new Date('2026-11-30T06:00:00.000Z');

const data = {
  suggest: true,
  therapist: { id: 't1', name: 'Irene Cherian', designation: 'Consultant Psychologist', photo: null },
  last_session: { id: 's1', date: '2026-11-26', type: 'individual' },
  slots: [
    { date: '2026-11-30', time: '20:00:00', startsAt: '2026-11-30T14:30:00.000Z' },
    { date: '2026-12-01', time: '19:00:00', startsAt: '2026-12-01T13:30:00.000Z' },
    { date: '2026-12-05', time: '10:30:00', startsAt: '2026-12-05T05:00:00.000Z' },
    { date: '2026-12-06', time: '10:30:00', startsAt: '2026-12-06T05:00:00.000Z' },
  ],
};

const book = () => screen.getByRole('link');

describe('FollowUpSheet', () => {
  it('shows the therapist, the last session, and three chips with the first picked', () => {
    render(<FollowUpSheet data={data} tz={tz} now={now} onClose={() => {}} onBookAnother={() => {}} />);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Irene Cherian')).toBeInTheDocument();
    expect(screen.getByText('Last session 4 days ago')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Book your next session with Irene?' })).toBeInTheDocument();
    const chips = screen.getAllByRole('button', { pressed: true }).concat(screen.getAllByRole('button', { pressed: false }));
    expect(chips).toHaveLength(3);
    expect(screen.getByRole('button', { pressed: true })).toHaveTextContent('Today8:00 PM');
    expect(book()).toHaveTextContent('Book Today, 8:00 PM');
    expect(book()).toHaveAttribute('href', '/book/irene-cherian?type=individual&date=2026-11-30&time=20%3A00%3A00');
  });

  it('moves the label and the link with the picked chip', () => {
    render(<FollowUpSheet data={data} tz={tz} now={now} onClose={() => {}} onBookAnother={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Sat\s*10:30 AM/ }));
    expect(screen.getByRole('button', { pressed: true })).toHaveTextContent('Sat10:30 AM');
    expect(book()).toHaveTextContent('Book Sat 5 Dec, 10:30 AM');
    expect(book()).toHaveAttribute('href', '/book/irene-cherian?type=individual&date=2026-12-05&time=10%3A30%3A00');
  });

  it('sessions already paid for: the package\'s booking, with and without a time (story 2.4)', () => {
    const { rerender } = render(<FollowUpSheet data={{ ...data, package_id: 'cp-1' }} tz={tz} now={now} onClose={() => {}} onBookAnother={() => {}} />);
    expect(book()).toHaveAttribute('href', '/book/irene-cherian?package=cp-1&date=2026-11-30&time=20%3A00%3A00');
    rerender(<FollowUpSheet data={{ ...data, package_id: 'cp-1', slots: [] }} tz={tz} now={now} onClose={() => {}} onBookAnother={() => {}} />);
    expect(book()).toHaveAttribute('href', '/book/irene-cherian?package=cp-1');
  });

  it('offers See available times when nothing is free', () => {
    render(<FollowUpSheet data={{ ...data, slots: [] }} tz={tz} now={now} onClose={() => {}} onBookAnother={() => {}} />);
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    expect(book()).toHaveTextContent('See available times');
    expect(book()).toHaveAttribute('href', '/book/irene-cherian');
  });

  it('closes from the X and from Escape, and hands Book another therapist up', () => {
    const onClose = jest.fn();
    const onBookAnother = jest.fn();
    render(<FollowUpSheet data={data} tz={tz} now={now} onClose={onClose} onBookAnother={onBookAnother} />);
    const closes = screen.getAllByRole('button', { name: 'Close' });
    fireEvent.click(closes[closes.length - 1]); // the floating X
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole('button', { name: 'Book another therapist' }));
    expect(onBookAnother).toHaveBeenCalledTimes(1);
  });
});
