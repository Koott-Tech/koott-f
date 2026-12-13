/**
 * What Booking's Review shows on the bill (story 3.3, requirement 11; B2, B7).
 *
 * Nothing here decides what is charged: create-order re-checks the price and the
 * coupon and works out the GST itself (koott-b utils/tax.js), and Razorpay opens on
 * the amount koott-b answers. These numbers only draw the bill the same way.
 *
 *   taxFor(subtotal, setting)   koott-b's taxFor, line for line (whole paise, half up):
 *                                 off       taxAmount 0, total = subtotal
 *                                 added     taxAmount = subtotal × rate / 100, total = subtotal + taxAmount
 *                                 included  taxAmount = subtotal × rate / (100 + rate), total = subtotal
 *   bookingBill({...})          the bill's lines, as today plus the GST line and "You saved"
 */

const MODES = ['off', 'included', 'added'];
const toPaise = (rupees) => Math.round(Number(rupees) * 100);
const divideHalfUp = (numerator, denominator) => Math.floor((2 * numerator + denominator) / (2 * denominator));

/** GST on an amount in rupees (the amount after any coupon), as koott-b works it out. */
export function taxFor(subtotal, setting) {
  const amount = Number(subtotal);
  if (!Number.isFinite(amount) || amount < 0) return { mode: 'off', ratePercent: 0, taxAmount: 0, total: 0 };
  const mode = MODES.includes(setting?.mode) ? setting.mode : 'off';
  const ratePercent = Number(setting?.ratePercent);
  if (mode === 'off' || !Number.isFinite(ratePercent) || ratePercent <= 0 || ratePercent > 28) {
    return { mode: 'off', ratePercent: 0, taxAmount: 0, total: amount };
  }
  const rateHundredths = Math.round(ratePercent * 100);
  const subtotalPaise = toPaise(amount);
  if (mode === 'added') {
    const taxPaise = divideHalfUp(subtotalPaise * rateHundredths, 10000);
    return { mode, ratePercent, taxAmount: taxPaise / 100, total: (subtotalPaise + taxPaise) / 100 };
  }
  const taxPaise = divideHalfUp(subtotalPaise * rateHundredths, 10000 + rateHundredths);
  return { mode, ratePercent, taxAmount: taxPaise / 100, total: amount };
}

/**
 * The bill for one booking.
 *   price      the plan's price (what the order sends as `amount`)
 *   unit       one single session's price (the "x ₹…" in Plan Total)
 *   sessions   how many sessions the plan holds
 *   coupon     koott-b's coupon answer { code, discountAmount, finalAmount } or null
 *   tax        GET /public/tax { mode, ratePercent } or null (off)
 *   package    true when booking from a package already paid for (nothing to pay)
 */
export function bookingBill({ price, unit, sessions = 1, coupon = null, tax = null, package: fromPackage = false }) {
  const n = Math.max(Number(sessions) || 1, 1);
  const total = fromPackage ? 0 : Number(price || 0);
  const planTotal = fromPackage ? 0 : Math.round(Number(unit || 0) * n);
  const packDiscount = !fromPackage && n > 1 ? Math.max(Math.round(Number(unit || 0) * n - total), 0) : 0;
  const couponDiscount = coupon ? Number(coupon.discountAmount || 0) : 0;
  const subtotal = coupon ? Number(coupon.finalAmount) : total;
  const gst = fromPackage ? taxFor(0, null) : taxFor(subtotal, tax);
  return {
    sessions: n,
    unit: Number(unit || 0),
    planTotal,
    packDiscount,
    couponDiscount,
    subtotal,
    taxMode: gst.mode,
    taxRatePercent: gst.ratePercent,
    taxAmount: gst.taxAmount,
    total: gst.total,
    saved: packDiscount + couponDiscount,
  };
}
