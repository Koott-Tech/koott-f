/** @jest-environment jsdom */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ModeStep, mapsUrl } from '../steps/ModeStep';
import { SlotStep } from '../steps/SlotStep';
import { ReviewStep, reviewDate, reviewTimes } from '../steps/ReviewStep';
import { BookingForStep } from '../steps/BookingForStep';
import { PlanStep } from '../steps/PlanStep';
import { zoneById } from '@/lib/bookingZones';
import { bookingBill } from '@/lib/bookingPrice';
import { CANCEL_REFUND_LINE, PACK_CANCEL_LINE, PLAN_CANCEL_LINE, RESCHEDULE_LINE } from '@/lib/policy';

// 3:00 PM IST on Tue 8 Dec 2026 (the gate's day).
const AT = '2026-12-08T09:30:00.000Z';

describe('Review dates and times are the chosen zone\'s', () => {
  it('in IST', () => {
    expect(reviewDate(AT, 'Asia/Kolkata')).toBe('8 Dec, 2026');
    expect(reviewTimes(AT, 50, 'Asia/Kolkata')).toBe('3:00 PM - 3:50 PM');
  });
  it('in Los Angeles the day moves back', () => {
    expect(reviewDate('2026-12-08T03:30:00.000Z', 'America/Los_Angeles')).toBe('7 Dec, 2026');
    expect(reviewTimes('2026-12-08T03:30:00.000Z', 80, 'America/Los_Angeles')).toBe('7:30 PM - 8:50 PM');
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
    name: 'Meera Nair', photo: '', role: 'Clinical Psychologist', initials: 'MN', onTherapist: jest.fn(),
    kind: 'individual', plan, planName: '3 session pack', pkgMode: null,
    slot: { startsAt: AT }, tz: 'Asia/Kolkata', zone: zoneById('IST'),
    sessionPlace: 'online', sessionMode: 'video', clinicAddress: '',
    onCoupon: jest.fn(), onRemoveCoupon: jest.fn(), onEdit: jest.fn(),
  };

  it('bills Plan Total, pack discount, coupon and Total; Good to know reads lib/policy', () => {
    const coupon = { code: 'FIRSTSTEP', originalAmount: 4200, discountAmount: 200, finalAmount: 4000 };
    const bill = bookingBill({ price: 4200, unit: 1500, sessions: 3, coupon, tax: { mode: 'off', ratePercent: 0 } });
    render(<ReviewStep {...props} bill={bill} coupon={coupon} />);
    expect(screen.getByText('Plan Total')).toBeTruthy();
    expect(screen.getByText('− ₹300')).toBeTruthy();
    expect(screen.getByText('− ₹200')).toBeTruthy();
    expect(screen.queryByText('Govt. Taxes')).toBeNull();
    expect(screen.getByText('You saved ₹500 on this booking')).toBeTruthy();
    expect(screen.getByText(RESCHEDULE_LINE)).toBeTruthy();
    expect(screen.getByText(PACK_CANCEL_LINE)).toBeTruthy();
    expect(screen.queryByText(CANCEL_REFUND_LINE)).toBeNull();
    expect(screen.getByText('Unused sessions in your pack stay valid for 90 days.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(props.onRemoveCoupon).toHaveBeenCalled();
  });

  it('cancelling: a full refund for a single session, a verified one for a pack bought now or before, none for a plan', () => {
    const one = bookingBill({ price: 1500, unit: 1500, sessions: 1, tax: { mode: 'off', ratePercent: 0 } });
    const { rerender } = render(<ReviewStep {...props} plan={{ id: 'i', session_count: 1, price: 1500 }} planName="Individual" bill={one} />);
    expect(screen.getByText(CANCEL_REFUND_LINE)).toBeTruthy();
    rerender(<ReviewStep {...props} bill={one} pkgMode={{ id: 'g1' }} />);
    expect(screen.getByText(PACK_CANCEL_LINE)).toBeTruthy();
    expect(screen.queryByText(CANCEL_REFUND_LINE)).toBeNull();
    rerender(<ReviewStep {...props} bill={one} pkgMode={{ id: 'g1', plan_id: 'plan1' }} />);
    expect(screen.getByText(PLAN_CANCEL_LINE)).toBeTruthy();
    expect(screen.queryByText(/your refund|full refund/)).toBeNull();
  });

  it('shows Govt. Taxes only when koott-b charges GST', () => {
    const bill = bookingBill({ price: 1500, unit: 1500, sessions: 1, coupon: null, tax: { mode: 'added', ratePercent: 18 } });
    render(<ReviewStep {...props} plan={{ ...plan, session_count: 1, price: 1500 }} bill={bill} coupon={null} />);
    expect(screen.getByText('Govt. Taxes')).toBeTruthy();
    expect(screen.getByText('₹270')).toBeTruthy();
    expect(screen.getByText('₹1,770')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Have a coupon\?/ }));
    expect(props.onCoupon).toHaveBeenCalled();
  });

  it('in person: the Mode row carries the clinic address', () => {
    const bill = bookingBill({ price: 1500, unit: 1500, sessions: 1, coupon: null, tax: null });
    render(<ReviewStep {...props} sessionPlace="in_person" sessionMode={null} clinicAddress="12 MG Road, Kochi" bill={bill} coupon={null} />);
    expect(screen.getByRole('button', { name: /Mode\s*In-person · 50 min\s*12 MG Road, Kochi/ })).toBeTruthy();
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
/* 31 Dec design: the packs, then "Or just one"; a pack already paid for above them. */
describe('PlanStep', () => {
  const single = { id: 'p1', price: '1299.00', package_type: 'individual', session_count: 1 };
  const pack = { id: 'p3', price: '3499.00', package_type: 'package_3', session_count: 3, validity_days: 90 };
  const offer = { id: 'cp1', plan_id: 'plan-1', plan_name: 'Care Pack', total_sessions: 3, remaining_sessions_for_booking: 2, expires_at: '2027-03-30T10:00:00Z' };
  const props = { singles: [single], bundles: [pack], plan: null, singleOf: () => 1299, onPick: jest.fn() };

  it('what a pack saves, what each session costs, and until when, from the real prices', () => {
    render(<PlanStep {...props} />);
    const card = screen.getByRole('button', { name: /^3 sessions/ });
    expect(card.textContent).toBe('3 sessionsSave ₹398₹1,166 each · use in 3 months₹3,499instead of ₹3,897');
    fireEvent.click(card);
    expect(props.onPick).toHaveBeenCalledWith(pack);
    expect(screen.getByText('Or just one')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Single session/ }).textContent).toBe('Single session50 min₹1,299');
  });

  it('no validity on the plan: that part is left out; no single to compare with: nothing is saved', () => {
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
