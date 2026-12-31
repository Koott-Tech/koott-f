// Coupons: POST /coupons/validate, shaped as koott-b's couponController.checkCoupon
// answers. A good code: { success, data: { code, label, description, originalAmount,
// discountAmount, finalAmount } }. A code that does not hold: status 200 with
// { success: false, message } (koott-b's own reason). The maths is koott-b's
// couponService (computeDiscount and the minimum-order check), line for line, so a
// journey's Review can be held to what create-order charges (H89).

/** A flat ₹200 off, any amount. */
export const TEST_COUPON = 'FIRSTSTEP';
/** 10% off, at most ₹500, on an order of ₹3000 or more (the packs, not a single). */
export const PACK_COUPON = 'PACK10';
const COUPONS = {
  [TEST_COUPON]: { code: TEST_COUPON, discount_type: 'fixed', discount_value: 200, max_discount_amount: null, min_order_amount: 0, description: 'Your first session' },
  [PACK_COUPON]: { code: PACK_COUPON, discount_type: 'percentage', discount_value: 10, max_discount_amount: 500, min_order_amount: 3000, description: 'Packs' },
};
export const UNKNOWN_COUPON_REASON = 'That coupon code is not recognised.';
export const minOrderReason = (min) => `This coupon needs a minimum order of ₹${min}.`;

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

/** koott-b's validateCoupon for a code and an amount: { valid: false, reason } or the figures. */
export function checkCoupon(code, amount) {
  const c = COUPONS[String(code || '').trim().toUpperCase()];
  if (!c) return { valid: false, reason: UNKNOWN_COUPON_REASON };
  const orderAmount = Number(amount) || 0;
  if (c.min_order_amount > 0 && orderAmount < c.min_order_amount) return { valid: false, reason: minOrderReason(c.min_order_amount) };
  let discount = c.discount_type === 'fixed' ? c.discount_value : (orderAmount * c.discount_value) / 100;
  if (c.discount_type !== 'fixed' && c.max_discount_amount != null && discount > c.max_discount_amount) discount = c.max_discount_amount;
  discount = round2(Math.min(Math.max(discount, 0), orderAmount));
  if (discount <= 0) return { valid: false, reason: 'That coupon does not apply to this booking.' };
  return {
    valid: true,
    code: c.code,
    label: c.discount_type === 'fixed' ? `₹${c.discount_value} off` : `${c.discount_value}% off`,
    description: c.description,
    originalAmount: round2(orderAmount),
    discountAmount: discount,
    finalAmount: round2(orderAmount - discount),
  };
}

/** The coupon applied to an amount, or null. */
export function couponFor(code, amount) {
  const r = checkCoupon(code, amount);
  if (!r.valid) return null;
  const { valid, ...figures } = r; // eslint-disable-line no-unused-vars
  return figures;
}

/** POST /coupons/validate */
export function validateCoupon(ctx) {
  const { code, amount } = ctx.body || {};
  if (!code) return ctx.raw(400, { success: false, message: 'Enter a coupon code.' });
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) return ctx.raw(400, { success: false, message: 'A valid order amount is required.' });
  const r = checkCoupon(code, n);
  return r.valid ? couponFor(code, n) : ctx.raw(200, { success: false, message: r.reason });
}

/**
 * GET /clients/coupons → data: the client's own offers ("For you" in booking's coupon sheet),
 * shaped as koott-b's clientExtras.getCoupons. None, unless a journey answers with some:
 * `clientCoupons([PACK_COUPON])`.
 */
export const clientCoupons = (codes = []) => ({
  coupons: codes.map((code) => COUPONS[code]).map((c) => ({
    code: c.code,
    label: c.discount_type === 'fixed' ? `₹${c.discount_value} off` : `${c.discount_value}% off`,
    description: c.description,
    min_order_amount: c.min_order_amount,
    expires_at: null,
  })),
});
