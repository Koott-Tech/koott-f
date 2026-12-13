/**
 * Booking's bill (story 3.3, requirement 11; B2): the GST line mirrors koott-b's
 * taxFor (utils/tax.js, 3.14) to the paisa, and the frontend adds no tax of its own.
 */
import { bookingBill, taxFor } from '@/lib/bookingPrice';

describe('taxFor (koott-b utils/tax.js, line for line)', () => {
  test('off: no tax, the price as is', () => {
    expect(taxFor(1500, { mode: 'off', ratePercent: 0 })).toEqual({ mode: 'off', ratePercent: 0, taxAmount: 0, total: 1500 });
    expect(taxFor(1500, null)).toEqual({ mode: 'off', ratePercent: 0, taxAmount: 0, total: 1500 });
  });

  test('added: on top, rounded half up to the paisa', () => {
    expect(taxFor(1500, { mode: 'added', ratePercent: 18 })).toEqual({ mode: 'added', ratePercent: 18, taxAmount: 270, total: 1770 });
    expect(taxFor(99.99, { mode: 'added', ratePercent: 18 })).toEqual({ mode: 'added', ratePercent: 18, taxAmount: 18, total: 117.99 });
    expect(taxFor(0.25, { mode: 'added', ratePercent: 18 }).taxAmount).toBe(0.05); // 4.5 paise → 5
  });

  test('included: inside the price', () => {
    expect(taxFor(1180, { mode: 'included', ratePercent: 18 })).toEqual({ mode: 'included', ratePercent: 18, taxAmount: 180, total: 1180 });
    expect(taxFor(1500, { mode: 'included', ratePercent: 18 }).taxAmount).toBe(228.81);
  });

  test('an unknown mode or a rate out of range is off', () => {
    expect(taxFor(1500, { mode: 'vat', ratePercent: 18 }).mode).toBe('off');
    expect(taxFor(1500, { mode: 'added', ratePercent: 40 }).total).toBe(1500);
  });
});

describe('bookingBill', () => {
  test('a single session: the price, no discount, nothing saved', () => {
    expect(bookingBill({ price: 1500, unit: 1500, sessions: 1 })).toMatchObject({
      planTotal: 1500, packDiscount: 0, couponDiscount: 0, subtotal: 1500, taxAmount: 0, taxMode: 'off', total: 1500, saved: 0,
    });
  });

  test('a pack: plan total at the single price, the pack discount, what was saved', () => {
    expect(bookingBill({ price: 4050, unit: 1500, sessions: 3 })).toMatchObject({
      planTotal: 4500, packDiscount: 450, subtotal: 4050, total: 4050, saved: 450,
    });
  });

  test('a coupon: koott-b\'s final amount is the subtotal, its discount is saved too', () => {
    const coupon = { code: 'FIRSTSTEP', discountAmount: 200, finalAmount: 3850 };
    expect(bookingBill({ price: 4050, unit: 1500, sessions: 3, coupon })).toMatchObject({
      couponDiscount: 200, subtotal: 3850, total: 3850, saved: 650,
    });
  });

  test('GST added goes on the amount after the coupon', () => {
    const coupon = { code: 'FIRSTSTEP', discountAmount: 200, finalAmount: 1300 };
    expect(bookingBill({ price: 1500, unit: 1500, coupon, tax: { mode: 'added', ratePercent: 18 } })).toMatchObject({
      subtotal: 1300, taxAmount: 234, taxMode: 'added', total: 1534,
    });
  });

  test('a session from a package: nothing to pay', () => {
    expect(bookingBill({ price: 4050, unit: 1500, sessions: 3, package: true })).toMatchObject({
      planTotal: 0, packDiscount: 0, total: 0, saved: 0,
    });
  });
});
