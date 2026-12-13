// Coupons: POST /coupons/validate, shaped as koott-b's couponController.checkCoupon
// answers. A good code: { success, data: { code, label, description, originalAmount,
// discountAmount, finalAmount } }. A code that does not hold: status 200 with
// { success: false, message } (koott-b's own reason).

/** The one code that holds here: ₹200 off. */
export const TEST_COUPON = 'FIRSTSTEP';
const COUPONS = {
  [TEST_COUPON]: { code: TEST_COUPON, discount: 200, label: '₹200 off', description: 'Your first session' },
};
export const UNKNOWN_COUPON_REASON = 'That coupon code is not recognised.';

/** The coupon applied to an amount, or null. */
export function couponFor(code, amount) {
  const c = COUPONS[String(code || '').trim().toUpperCase()];
  if (!c) return null;
  const discountAmount = Math.min(c.discount, amount);
  return {
    code: c.code, label: c.label, description: c.description,
    originalAmount: amount, discountAmount, finalAmount: amount - discountAmount,
  };
}

/** POST /coupons/validate */
export function validateCoupon(ctx) {
  const { code, amount } = ctx.body || {};
  if (!code) return ctx.raw(400, { success: false, message: 'Enter a coupon code.' });
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) return ctx.raw(400, { success: false, message: 'A valid order amount is required.' });
  const c = couponFor(code, n);
  return c || ctx.raw(200, { success: false, message: UNKNOWN_COUPON_REASON });
}
