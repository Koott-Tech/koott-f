/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { SessionCard, sessionWhen, shortRef } from '../SessionCard';

// The session card of the account screens (Figma 10946:9917 ahead, 10947:9915 past;
// 31 Dec). Times are India's, IST first.

const ID = 'c81f2a90-3333-4c2d-9e03-000000000002';
const AT = new Date('2026-12-10T18:00:00+05:30'); // Thu 10 Dec, 6:00 PM IST
const meera = { name: 'Meera Nair', photo: '', role: 'Clinical psychologist' };

beforeEach(() => jest.useFakeTimers({ now: new Date('2026-12-08T04:30:00Z'), doNotFake: ['queueMicrotask'] }));
afterEach(() => jest.useRealTimers());

describe('past', () => {
  test('therapist, the India day and time, the chip and the booking reference', () => {
    render(<SessionCard therapist={meera} status={{ label: 'Done', tone: 'good' }} startsAt={AT} bookingId={ID} />);
    const card = screen.getByRole('article');
    expect(within(card).getByText('Meera Nair')).toBeInTheDocument();
    expect(within(card).getByText('Done')).toBeInTheDocument();
    expect(within(card).getByText('Thu, 10 Dec, 6:00 PM')).toBeInTheDocument();
    expect(within(card).getByText('ID C81F2A90')).toBeInTheDocument();
    expect(card).toHaveAttribute('data-session-card', 'past');
  });

  test('a foot that rates: one tap calls onRate, and the given stars stay', () => {
    const onRate = jest.fn();
    const { rerender } = render(<SessionCard therapist={meera} startsAt={AT} rating={{ value: 0, onRate }} />);
    expect(screen.getByRole('radiogroup', { name: 'Rate your session with Meera Nair' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: '4 stars' }));
    expect(onRate).toHaveBeenCalledWith(4);
    rerender(<SessionCard therapist={meera} startsAt={AT} rating={{ value: 4, onRate }} />);
    expect(screen.getByRole('radio', { name: '4 stars' })).toBeChecked();
  });

  test('a foot that says what was refunded, in place of the reference', () => {
    render(<SessionCard therapist={meera} startsAt={AT} bookingId={ID} refunded="₹1,200 refunded" />);
    expect(screen.getByText('₹1,200 refunded')).toBeInTheDocument();
    expect(screen.queryByText(/^ID/)).not.toBeInTheDocument();
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
  });

  test('Details answers; with no therapist yet it is "Your therapist"', () => {
    const open = jest.fn();
    render(<SessionCard startsAt={AT} onViewDetails={open} />);
    expect(screen.getByText('Your therapist')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Details/ }));
    expect(open).toHaveBeenCalled();
  });
});

describe('next', () => {
  const next = (props) => render(
    <SessionCard variant="next" therapist={meera} startsAt={AT} meetUrl="https://meet.google.com/kot-tegt-abc"
      primary={{ label: 'Join session', icon: 'video-recorder', onPress: () => {} }} {...props} />,
  );
  const clock = () => screen.getByRole('article').querySelector('[data-session-clock]');

  test('a client in India sees only the IST clock', () => {
    next({ clientTimeZone: 'Asia/Kolkata' });
    expect(clock()).toHaveTextContent(/^Thu, 10 Dec, 6:00 PMIST$/);
  });

  test('a client abroad sees IST first, then "or" their own time and zone', () => {
    next({ clientTimeZone: 'Europe/London' });
    expect(Array.from(clock().children).map((n) => n.textContent)).toEqual(['Thu, 10 Dec, 6:00 PM', 'IST', 'or 12:30 PM', 'GMT']);
  });

  test('a moved session: the old time struck through, said as such', () => {
    next({ was: new Date('2026-12-09T18:00:00+05:30') });
    expect(screen.getByRole('article').querySelector('s')).toHaveTextContent('Moved from Wed, 9 Dec, 6:00 PM');
  });

  test('the role, the meeting link with copy, the note, the menu, Join, and a tap opens the session', () => {
    const onOpen = jest.fn();
    next({ note: <p>note slot</p>, menu: <button type="button">More</button>, onOpen });
    expect(screen.getByText('Clinical psychologist')).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'meet.google.com/kot-tegt-abc' });
    expect(link).toHaveAttribute('href', 'https://meet.google.com/kot-tegt-abc');
    expect(link).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('button', { name: 'Copy the meeting link' })).toBeInTheDocument();
    expect(screen.getByText('note slot')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'More' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Join session' })).toBeEnabled();
    // Named by its own text, so the name holds what is seen (WCAG 2.5.3).
    expect(screen.getByRole('button', { name: /^Session with/ })).not.toHaveAttribute('aria-label');
    fireEvent.click(screen.getByRole('button', { name: /^Session with Meera Nair.*, details$/ }));
    expect(onOpen).toHaveBeenCalled();
  });

  test('in person: the address instead of the link', () => {
    next({ meetUrl: '', place: { inPerson: true, address: 'Koott, Kochi', mapsUrl: 'https://maps.example/k' }, primary: null, wait: 'See you on Thursday' });
    expect(screen.getByText('Koott, Kochi')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copy the meeting link' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Directions' })).toHaveAttribute('href', 'https://maps.example/k');
  });

  test('before joining opens: a line, no button', () => {
    next({ primary: null, wait: 'Join opens at 5:45 PM' });
    expect(screen.getByText('Join opens at 5:45 PM')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Join/ })).not.toBeInTheDocument();
  });
});

test('sessionWhen: Today on the day, IST named only to a client on another clock', () => {
  const now = new Date('2026-12-10T05:00:00+05:30').getTime();
  expect(sessionWhen(AT, { now })).toBe('Today, 6:00 PM');
  expect(sessionWhen(AT, { now, relative: false, clientTimeZone: 'Asia/Kolkata' })).toBe('Thu, 10 Dec, 6:00 PM');
  expect(sessionWhen(AT, { now, relative: false, clientTimeZone: 'Europe/London' })).toBe('Thu, 10 Dec, 6:00 PM IST');
  expect(sessionWhen(AT, { now: now - 24 * 60 * 60 * 1000 })).toBe('Tomorrow, 6:00 PM');
  expect(sessionWhen(null)).toBe('');
});

test('shortRef', () => {
  expect(shortRef(ID)).toBe('C81F2A90');
  expect(shortRef('')).toBe('');
});
