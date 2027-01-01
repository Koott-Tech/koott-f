/** @jest-environment jsdom */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ModeStep, mapsUrl } from '../steps/ModeStep';
import { SlotStep } from '../steps/SlotStep';
import { ReviewStep } from '../steps/ReviewStep';
import { BookingForStep } from '../steps/BookingForStep';
import { PlanStep } from '../steps/PlanStep';
import { zoneById } from '@/lib/bookingZones';
import { bookingBill } from '@/lib/bookingPrice';
import { lateNote } from '../steps/PayBar';
import { HeldPill } from '../steps/ReviewHeader';
import { whenText } from '../sessionWords';

// 3:00 PM IST on Tue 8 Dec 2026 (the gate's day).
const AT = '2026-12-08T09:30:00.000Z';

describe('Review dates and times are the chosen zone\'s', () => {
  const before = Date.parse('2026-12-01T00:00:00Z');
  it('in IST, and Today on the day', () => {
    expect(whenText(AT, 'Asia/Kolkata', before)).toBe('Tue, 8 Dec, 3:00 PM');
    expect(whenText(AT, 'Asia/Kolkata', Date.parse(AT) - 36e5)).toBe('Today, 3:00 PM');
  });
  it('in Los Angeles the day moves back', () => {
    expect(whenText('2026-12-08T03:30:00.000Z', 'America/Los_Angeles', before)).toBe('Mon, 7 Dec, 7:30 PM');
  });
});

describe('the note over Pay', () => {
  const at = Date.parse(AT);
  it('only inside the 24 hours, and says today only on the day', () => {
    expect(lateNote(AT, 'Asia/Kolkata', at - 25 * 36e5)).toBe('');
    expect(lateNote(AT, 'Asia/Kolkata', at - 24 * 36e5)).toBe('');
    expect(lateNote(AT, 'Asia/Kolkata', at - 23 * 36e5)).toMatch(/24 hours/);
    expect(lateNote(AT, 'Asia/Kolkata', at - 2 * 36e5)).toMatch(/[Tt]oday/);
    expect(lateNote(null, 'Asia/Kolkata', at)).toBe('');
  });
});

describe('the Held pill', () => {
  it('no hold, no pill; its last minute is marked', () => {
    const { container, rerender } = render(<HeldPill left="" />);
    expect(container.firstChild).toBeNull();
    rerender(<HeldPill left="9:48" />);
    expect(container.firstChild.textContent).toBe('Held 9:48');
    expect(container.firstChild.dataset.held).toBe('');
    rerender(<HeldPill left="0:42" />);
    expect(container.firstChild.dataset.held).toBe('ending');
  });
});

describe('ModeStep', () => {
  const props = { onPlace: jest.fn(), onMode: jest.fn(), onInPerson: jest.fn() };

  it('online: a tap on a call mode is the answer', () => {
    render(<ModeStep {...props} place="online" mode={null} />);
    fireEvent.click(screen.getByRole('button', { name: 'Video call' }));
    expect(props.onMode).toHaveBeenCalledWith('video');
  });

  it('in person: no call rows; the clinic address and a maps link in a new tab', () => {
    render(<ModeStep {...props} place="in_person" mode={null} address="12 MG Road, Kochi" />);
    expect(screen.queryByRole('button', { name: 'Video call' })).toBeNull();
    expect(screen.getByText('12 MG Road, Kochi')).toBeTruthy();
    const link = screen.getByRole('link', { name: 'Open in Maps' });
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
    expect(link.getAttribute('href')).toBe('https://www.google.com/maps/search/?api=1&query=12%20MG%20Road%2C%20Kochi');
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(props.onInPerson).toHaveBeenCalled();
  });

  it('a stored maps link wins', () => {
    expect(mapsUrl('x', 'https://maps.app.goo.gl/abc')).toBe('https://maps.app.goo.gl/abc');
  });
});

describe('SlotStep', () => {
  const base = {
    todayKey: '2026-12-08', stripDays: ['2026-12-08', '2026-12-09', '2026-12-10'], stripBusy: false,
    day: '2026-12-08', onDay: jest.fn(), collapsed: false, onClearPicked: jest.fn(),
    monthOpen: false, onToggleMonth: jest.fn(), month: new Date(2026, 11, 1), onMonth: jest.fn(),
    openDays: {}, daysBusy: false, daysErr: '', onMonthDay: jest.fn(), soonErr: '', onRetry: jest.fn(),
    slot: null, onPick: jest.fn(), zone: zoneById('IST'), onZone: jest.fn(),
  };
  const slots = { '2026-12-08': [{ startsAt: AT, label: '3:00 PM' }], '2026-12-09': [] };
  const freeOn = (k) => slots[k] || [{ startsAt: 'x', label: '9:00 AM' }];

  it('draws Today, a Full day, and the free starts; a time is the answer', () => {
    render(<SlotStep {...base} freeOn={freeOn} />);
    expect(screen.getByRole('button', { name: /Today\s*8 December/ }).getAttribute('aria-pressed')).toBe('true');
    const full = screen.getByRole('button', { name: /9 December\s*Full/ });
    expect(full.disabled).toBe(true);
    fireEvent.click(within(screen.getByRole('group', { name: 'Free start times' })).getByRole('button', { name: '3:00 PM' }));
    expect(base.onPick).toHaveBeenCalledWith(slots['2026-12-08'][0]);
    expect(screen.getByRole('button', { name: /Time zone\s*IST/ })).toBeTruthy();
  });

  it('a date from the month collapses the strip to one card with a clear', () => {
    render(<SlotStep {...base} collapsed day="2026-12-30" freeOn={freeOn} />);
    expect(screen.queryByRole('button', { name: /Today/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Clear the date' }));
    expect(base.onClearPicked).toHaveBeenCalled();
  });
});

describe('ReviewStep', () => {
  const plan = { id: 'p3', package_type: 'package_3', session_count: 3, price: 4200, validity_days: 90 };
  const props = {
    name: 'Meera Nair', photo: '', role: 'Clinical Psychologist', initials: 'MN',
    kind: 'individual', plan, pkgMode: null,
    slot: { startsAt: AT }, tz: 'Asia/Kolkata', zone: zoneById('IST'),
    sessionPlace: 'online', sessionMode: 'video', clinicAddress: '',
    onCoupon: jest.fn(), onRemoveCoupon: jest.fn(), onEdit: jest.fn(),
  };
  const off = { mode: 'off', ratePercent: 0 };
  const part = (name) => screen.getByRole('button', { name });

  it('bills the plan, its saving, the coupon and what is to pay, and says what is saved', () => {
    const coupon = { code: 'FIRSTSTEP', originalAmount: 4200, discountAmount: 200, finalAmount: 4000 };
    const bill = bookingBill({ price: 4200, unit: 1500, sessions: 3, coupon, tax: off });
    render(<ReviewStep {...props} bill={bill} coupon={coupon} />);
    const box = screen.getByRole('region', { name: 'The bill' });
    expect(box.textContent).toMatch(/3 sessions₹4,500Plan saving− ₹300FIRSTSTEPRemove− ₹200To pay₹4,000You’re saving ₹500 in all/);
    expect(screen.queryByText('Govt. Taxes')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add a coupon' })).toBeNull();
    fireEvent.click(part('Remove FIRSTSTEP'));
    expect(props.onRemoveCoupon).toHaveBeenCalled();
  });

  it('shows Govt. Taxes only when koott-b charges GST', () => {
    const bill = bookingBill({ price: 1500, unit: 1500, sessions: 1, coupon: null, tax: { mode: 'added', ratePercent: 18 } });
    render(<ReviewStep {...props} plan={{ ...plan, session_count: 1, price: 1500 }} bill={bill} coupon={null} />);
    expect(screen.getByText('Govt. Taxes')).toBeTruthy();
    expect(screen.getByText('₹270')).toBeTruthy();
    expect(screen.getByText('₹1,770')).toBeTruthy();
    expect(screen.queryByText(/You’re saving/)).toBeNull();
    fireEvent.click(part('Add a coupon'));
    expect(props.onCoupon).toHaveBeenCalled();
  });

  it('four parts, each opening its own sheet; in person the place, changed with the time', () => {
    const bill = bookingBill({ price: 4200, unit: 1500, sessions: 3, coupon: null, tax: null });
    const { rerender } = render(<ReviewStep {...props} bill={bill} coupon={null} />);
    ['When', 'Session', 'Meet on', 'Plan'].forEach((label) => fireEvent.click(part(new RegExp(`^${label}: `))));
    expect(props.onEdit.mock.calls.map(([w]) => w)).toEqual(['slot', 'type', 'mode', 'plan']);
    expect(part(/^Plan: 3 sessions, Use by /)).toBeTruthy();
    props.onEdit.mockClear();
    rerender(<ReviewStep {...props} sessionPlace="in_person" sessionMode={null} clinicAddress="12 MG Road, Kochi" bill={bill} coupon={null} />);
    fireEvent.click(part(/^Where: Koott, Kochi, Address on WhatsApp/));
    expect(props.onEdit).toHaveBeenCalledWith('slot');
  });

  it('a session of a pack: nothing to pay, no coupon, and only the time can change', () => {
    const bill = bookingBill({ price: 0, unit: 1500, sessions: 1, coupon: null, tax: null });
    render(<ReviewStep {...props} plan={null} pkgMode={{ id: 'g1' }} pack={{ number: 2, total: 3, left: 1 }} bill={bill} coupon={null} />);
    expect(screen.getByText('Session 2 of 3')).toBeTruthy();
    expect(screen.getByRole('region', { name: 'The bill' }).textContent).toBe('From your pack₹0Left after this1 sessionTo pay₹0');
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });
});

describe('BookingForStep', () => {
  it('Myself first; "Add details" switches to someone else', () => {
    const onWho = jest.fn();
    render(
      <BookingForStep
        about={{ name: 'Asha', year: '1994', gender: 'female', email: 'a@b.c' }} onAbout={jest.fn()}
        emailLocked askEmail={false} who="myself" onWho={onWho} someone={{ name: '', relationship: '', age: '' }} onSomeone={jest.fn()}
      />,
    );
    expect(screen.queryByRole('textbox', { name: /Email/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
    expect(onWho).toHaveBeenCalledWith('someone');
  });
});

/* ── Story 8.2: a plan already bought, on the plan step ── */
/* 31 Dec design: the packs, then a single session; a pack already paid for above them. */
describe('PlanStep', () => {
  const single = { id: 'p1', price: '1299.00', package_type: 'individual', session_count: 1 };
  const pack = { id: 'p3', price: '3499.00', package_type: 'package_3', session_count: 3, validity_days: 90 };
  const offer = { id: 'cp1', plan_id: 'plan-1', plan_name: 'Care Pack', total_sessions: 3, remaining_sessions_for_booking: 2, expires_at: '2027-03-30T10:00:00Z' };
  const props = { singles: [single], bundles: [pack], plan: null, singleOf: () => 1299, onPick: jest.fn() };

  it('what a pack saves and what each session costs, from the real prices; three are recommended', () => {
    const onWhy = jest.fn();
    render(<PlanStep {...props} onWhy={onWhy} />);
    const card = screen.getByRole('button', { name: /^3 sessions/ });
    expect(card.textContent).toBe('3 sessionsRecommended₹1,166 each₹3,499Save ₹398');
    fireEvent.click(card);
    expect(props.onPick).toHaveBeenCalledWith(pack);
    fireEvent.click(screen.getByRole('button', { name: 'Give yourself 3 sessions to settle in' }));
    expect(onWhy).toHaveBeenCalledWith(pack);
    expect(screen.getByText('Single session')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^1 session/ }).textContent).toBe('1 session50 min₹1,299');
  });

  it('no single to compare with: nothing is saved', () => {
    render(<PlanStep {...props} singles={[]} bundles={[{ ...pack, validity_days: null }]} singleOf={() => 0} />);
    expect(screen.getByRole('button').textContent).toBe('3 sessions₹1,166 each₹3,499');
  });

  it('both consultations of a psychiatrist, by their length', () => {
    const rows = [15, 30].map((n) => ({ id: `m${n}`, price: n * 50, package_type: `psychiatry_${n}`, session_count: 1 }));
    render(<PlanStep {...props} singles={rows} bundles={[]} />);
    expect(screen.getAllByRole('button').map((x) => x.textContent)).toEqual(['15-min consultation₹750', '30-min consultation₹1,500']);
  });

  it('a pack already paid for: what is left, its end, one press, no price; the plans stay below', () => {
    const onPickOwned = jest.fn();
    render(<PlanStep {...props} offers={[offer]} onPickOwned={onPickOwned} />);
    const mine = screen.getByRole('region', { name: 'Care Pack' });
    expect(mine.textContent).toBe('2 of 3 sessions leftUse by 30 Mar 2027Use 1 session');
    fireEvent.click(within(mine).getByRole('button', { name: 'Use 1 session' }));
    expect(onPickOwned).toHaveBeenCalledWith(offer);
    expect(screen.getByRole('button', { name: /^3 sessions/ })).toBeTruthy();
  });
});
