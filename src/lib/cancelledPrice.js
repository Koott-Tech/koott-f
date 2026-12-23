/**
 * The price beside the status, in both edit forms. Picking a cancellation or a refund request makes it
 * ₹0. `price_before` is what stood there before the first of these, and comes back with any other
 * status, unless a price was typed in between. `null`: nothing to put back, as in a loaded session.
 * A session loaded as cancelled that is set back to that keeps its stored price.
 */
const isFree = (status) => status === 'cancelled' || status === 'refund_request';

export function pickStatus({ price, price_before }, status, loadedStatus) {
  if (isFree(status) && status !== loadedStatus) return { status, price: '0', price_before: price_before ?? price };
  return { status, price: price_before ?? price, price_before: null };
}

export const typePrice = (price) => ({ price, price_before: null });
