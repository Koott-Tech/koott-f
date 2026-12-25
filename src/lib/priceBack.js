import { toast } from '@/components/board/base/toast/toast';

/**
 * A session that was cancelled has the price ₹0. Put back (booked, no-show, completed), koott-b gives it its
 * price again where that is certain, and says in the answer's `price_back` what it did: { restored, price,
 * message } or { restored: false, code, message } (story 5.8). The second asks somebody to check the price, so
 * it stays until it is closed. Returns the new price, or null.
 */
export function sayPriceBack(data) {
  const back = data?.price_back;
  if (!back?.message) return null;
  if (back.restored) toast.info(back.message);
  else toast.info(back.message, { duration: Infinity });
  return back.restored && Number.isFinite(Number(back.price)) ? Number(back.price) : null;
}
