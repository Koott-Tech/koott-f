// Story 1.2 (CM-20): lib/format is the one home of money, date and time-zone
// formatting; these are the strings the pages showed before the move.
import {
  addWorkingDays, dayOf, formatCurrency, inr, inrRounded, money, nearWhen, offsetOf, stampOf, timeIn, whenOf, zoneLabel,
} from '@/lib/format';

const IST = 'Asia/Kolkata';
const at = new Date('2026-11-16T13:30:00Z'); // 7:00 PM IST

test('rupees', () => {
  expect(inr(120000)).toBe('₹1,20,000');
  expect(inr(null)).toBe('₹0');
  expect(inrRounded(1199.6)).toBe('₹1,200');
  expect(money(8100)).toBe('₹8,100');
  expect(money('x')).toBe('');
  expect(formatCurrency(200, 'USD')).toBe('$200');
  expect(formatCurrency(1500)).toBe('INR 1500');
  expect(formatCurrency(undefined)).toBe('');
});

test('dates and times in a zone', () => {
  expect(whenOf(at, IST)).toBe('Mon 16 Nov · 7:00 PM');
  expect(timeIn(at, IST)).toBe('7:00 PM');
  expect(dayOf(at.toISOString(), IST)).toBe('16 Nov 2026');
  expect(stampOf(at.toISOString(), IST)).toBe('16 Nov 2026, 7:00 PM');
  expect(offsetOf(IST, at)).toBe(330);
  expect(zoneLabel(IST)).toBe('IST');
  expect(nearWhen(null, IST)).toBe('');
  expect(addWorkingDays('2026-11-13T10:00:00', 1).getDay()).toBe(1); // Friday + 1 working day = Monday
});
