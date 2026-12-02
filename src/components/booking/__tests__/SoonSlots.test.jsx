/** @jest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import SoonSlots, { dayWord } from '@/components/booking/SoonSlots';

const tz = 'Asia/Kolkata';
const at = (msFromNow) => {
  const startsAt = new Date(Date.now() + msFromNow).toISOString();
  return { date: startsAt.slice(0, 10), time: '10:00:00', startsAt, label: '' };
};

describe('SoonSlots', () => {
  it('shows a loading state while the first fetch runs', () => {
    render(<SoonSlots busy tz={tz} />);
    expect(screen.getByText(/Finding the earliest times/)).toBeInTheDocument();
  });

  it('lists each slot with a day and a time, and picking one calls onPick with it', () => {
    const slots = [at(2 * 3600e3), at(26 * 3600e3), at(50 * 3600e3), at(74 * 3600e3)];
    const onPick = jest.fn();
    render(<SoonSlots slots={slots} tz={tz} onPick={onPick} />);
    const chips = screen.getAllByRole('button');
    expect(chips).toHaveLength(4);
    chips.forEach((c) => expect(c.textContent).toMatch(/^(Today|Tomorrow|\w{3} \d{1,2} \w{3}), \d{1,2}:\d{2}\s?[AP]M$/));
    fireEvent.click(chips[2]);
    expect(onPick).toHaveBeenCalledWith(slots[2]);
  });

  it('words the day as Today, Tomorrow, or a short date in the given zone', () => {
    const now = new Date('2026-11-30T06:00:00.000Z'); // 11:30 IST, 30 Nov
    expect(dayWord('2026-11-30T12:00:00.000Z', tz, now)).toBe('Today');
    expect(dayWord('2026-12-01T04:00:00.000Z', tz, now)).toBe('Tomorrow');
    expect(dayWord('2026-12-03T04:00:00.000Z', tz, now)).toBe('Thu 3 Dec');
    // 20:00 UTC on the 30th is already 1 Dec in IST
    expect(dayWord('2026-11-30T20:00:00.000Z', tz, now)).toBe('Tomorrow');
  });

  it('says when nothing is free and offers Schedule for later', () => {
    const onLater = jest.fn();
    render(<SoonSlots slots={[]} tz={tz} onLater={onLater} />);
    expect(screen.getByText('No times in the next two weeks')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Schedule for later' }));
    expect(onLater).toHaveBeenCalled();
  });

  it('shows the error with a Retry that calls onRetry', () => {
    const onRetry = jest.fn();
    render(<SoonSlots error tz={tz} onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toHaveTextContent('We could not load the free times.');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalled();
  });
});
