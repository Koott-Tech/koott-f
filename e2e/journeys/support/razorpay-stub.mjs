// Razorpay checkout, stubbed with a test-mode response. The booking flow loads
// https://checkout.razorpay.com/v1/checkout.js and calls `new window.Razorpay(options)`,
// `.on('payment.failed', fn)` and `.open()`. The stub answers that script with one
// that defines window.Razorpay and, on open(), either
//   'success'  calls options.handler with test-mode ids for the order, or
//   'fail'     fires payment.failed with a test-mode error (the card was declined).
// Nothing reaches Razorpay. A real Razorpay test-mode run is story 4.2's.
//
//   const checkout = await stubRazorpay(page, { outcome: 'fail' });  // after installMockBackend
//   await checkout.setOutcome('success');      // the next open() pays (script already loaded)
//   await checkout.opened()                    // what each open() was given, for checks
//
// Registered after installMockBackend, so it wins over that route's "abort the rest".

import { PAYMENT_ID, TEST_SIGNATURE } from '../../support/mock/fixtures/payments.mjs';

export const CHECKOUT_JS = 'https://checkout.razorpay.com/v1/checkout.js';

const script = (outcome) => `
(() => {
  const fallback = ${JSON.stringify(outcome)};
  function Razorpay(options) { this.options = options; this.handlers = {}; }
  Razorpay.prototype.on = function on(event, fn) { this.handlers[event] = fn; return this; };
  Razorpay.prototype.open = function open() {
    const o = this.options;
    // Told to the test (an exposed function), so it survives the page moving on.
    if (window.__e2eRazorpayOpened) window.__e2eRazorpayOpened({ key: o.key, order_id: o.order_id, amount: o.amount, currency: o.currency });
    const outcome = window.__razorpayOutcome || fallback;
    setTimeout(() => {
      if (outcome === 'fail') {
        const fn = this.handlers['payment.failed'];
        if (fn) fn({ error: {
          code: 'BAD_REQUEST_ERROR', description: 'Your payment could not be completed (test mode).',
          source: 'customer', step: 'payment_authorization', reason: 'payment_failed',
          metadata: { order_id: o.order_id, payment_id: ${JSON.stringify(PAYMENT_ID)} },
        } });
        return;
      }
      o.handler({ razorpay_order_id: o.order_id, razorpay_payment_id: ${JSON.stringify(PAYMENT_ID)}, razorpay_signature: ${JSON.stringify(TEST_SIGNATURE)} });
    }, 50);
  };
  Razorpay.prototype.close = function close() {};
  window.Razorpay = Razorpay;
})();
`;

export async function stubRazorpay(page, { outcome = 'success' } = {}) {
  const checkout = { outcome, served: 0 };
  await page.route(CHECKOUT_JS, (route) => {
    checkout.served += 1;
    return route.fulfill({ status: 200, contentType: 'application/javascript', body: script(checkout.outcome) });
  });
  const opened = [];
  await page.exposeFunction('__e2eRazorpayOpened', (info) => { opened.push(info); });
  checkout.opened = async () => [...opened];
  checkout.setOutcome = async (next) => {
    checkout.outcome = next;
    await page.evaluate((o) => { window.__razorpayOutcome = o; }, next);
  };
  return checkout;
}
