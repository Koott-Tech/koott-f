/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { SessionCard, shortRef } from '../SessionCard';

// Story 3.6, requirement 2: the session card My sessions draws (Figma 8063:4171 and
// 8064:26300), shared with Account (3.5). Times are India's, IST first.

const ID = 'c81f2a90-3333-4c2d-9e03-000000000002';
const AT = new Date('2026-12-10T18:00:00+05:30'); // Thu 10 Dec, 6:00 PM IST
const meera = { name: 'Meera Nair', photo: '', role: 'Clinical psychologist' };
const done = { label: 'Completed', icon: <svg data-testid="mark" /> };

beforeEach(() => jest.useFakeTimers({ now: new Date('2026-12-08T04:30:00Z'), doNotFake: ['queueMicrotask'] }));
afterEach(() => jest.useRealTimers());

describe('compact', () => {
  test('therapist, kind, status in words, the India day and the booking reference', () => {
    render(<SessionCard therapist={meera} kind="Video call · 50 min" status={done} startsAt={AT} bookingId={ID} />);
    const card = screen.getByRole('article');
    expect(within(card).getByText('Meera Nair')).toBeInTheDocument();
    expect(within(card).getByText('Video call · 50 min')).toBeInTheDocument();
    expect(within(card).getByText('Completed')).toBeInTheDocument();
    expect(within(card).getByTestId('mark')).toBeInTheDocument();
    expect(within(card).getByText('Thu 10 Dec · 6:00 PM')).toBeInTheDocument();
    expect(within(card).getByText('C81F2A90')).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Copy the booking id' })).toBeInTheDocument();
    expect(card).toHaveAttribute('data-session-card', 'compact');
  });

  test('a footer that rates: "Rate session" until a star is picked, one tap calls onRate', () => {
    const onRate = jest.fn();
    const { rerender } = render(<SessionCard therapist={meera} status={done} startsAt={AT} rating={{ value: 0, onRate }} />);
    expect(screen.getByText('Rate session')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: '4 stars' }));
    expect(onRate).toHaveBeenCalledWith(4);
    rerender(<SessionCard therapist={meera} status={done} startsAt={AT} rating={{ value: 4, onRate }} />);
    expect(screen.getByText('Your rating')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '4 stars' })).toBeChecked();
  });

  test('a footer that says what was refunded, or no footer at all', () => {
    const { rerender, container } = render(<SessionCard therapist={meera} startsAt={AT} refunded="₹1,200 refunded" />);
    expect(screen.getByText('₹1,200 refunded')).toBeInTheDocument();
    rerender(<SessionCard therapist={meera} startsAt={AT} />);
    expect(screen.queryByText(/refunded/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Rate session|Your rating/)).not.toBeInTheDocument();
    expect(container.querySelectorAll('[role="radiogroup"]')).toHaveLength(0);
  });

  test('View Details answers', () => {
    const open = jest.fn();
    render(<SessionCard therapist={meera} startsAt={AT} onViewDetails={open} />);
    fireEvent.click(screen.getByRole('button', { name: 'View Details' }));
    expect(open).toHaveBeenCalled();
  });

  test('no therapist yet: "Your therapist", initials only from a name', () => {
    render(<SessionCard startsAt={AT} />);
    expect(screen.getByText('Your therapist')).toBeInTheDocument();
  });
});

describe('next', () => {
  const next = (props) => render(
    <SessionCard variant="next" therapist={meera} startsAt={AT} meetUrl="https://meet.google.com/kot-tegt-abc"
      primary={{ label: 'Join Session', onPress: () => {} }} onViewDetails={() => {}} {...props} />,
  );

  test('a client in India sees only the IST clock', () => {
    next({ clientTimeZone: 'Asia/Kolkata' });
    const clock = screen.getByRole('article').querySelector('[data-session-clock]');
    expect(clock).toHaveTextContent(/^Thu 10 Dec, 6:00 PMIST$/);
    expect(within(clock).queryByText(/^or /)).not.toBeInTheDocument();
  });

  test('a client abroad sees IST first, then "or" their own time and zone', () => {
    next({ clientTimeZone: 'Europe/London' });
    const clock = screen.getByRole('article').querySelector('[data-session-clock]');
    expect(clock).toHaveTextContent(/^Thu 10 Dec, 6:00 PMISTor 12:30 PMGMT$/);
    const badges = Array.from(clock.children).map((n) => n.textContent);
    expect(badges).toEqual(['Thu 10 Dec, 6:00 PM', 'IST', 'or 12:30 PM', 'GMT']);
  });

  test('the role, the meeting link with copy, the note slot, Join and View Details', () => {
    next({ note: <p>note slot</p>, menu: <button type="button">More</button> });
    expect(screen.getByText('Clinical psychologist')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'https://meet.google.com/kot-tegt-abc' })).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('button', { name: 'Copy the meeting link' })).toBeInTheDocument();
    expect(screen.getByText('note slot')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'More' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Join Session' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'View Details' })).toBeInTheDocument();
  });

  test('in person: the address instead of the link', () => {
    next({ meetUrl: '', place: { inPerson: true, address: 'Koott, Kochi' }, primary: { label: 'Directions', href: 'https://maps.example/k' } });
    expect(screen.getByText('Koott, Kochi')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copy the meeting link' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Directions' })).toHaveAttribute('href', 'https://maps.example/k');
  });

  test('Join stays disabled with no link', () => {
    next({ meetUrl: '', primary: { label: 'Join Session', isDisabled: true } });
    expect(screen.getByRole('button', { name: 'Join Session' })).toBeDisabled();
  });
});

test('shortRef', () => {
  expect(shortRef(ID)).toBe('C81F2A90');
  expect(shortRef('')).toBe('');
});
