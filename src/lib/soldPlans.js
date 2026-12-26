/**
 * The therapist's plans a client can buy: switched on, and with a price. koott-b's public list
 * also has the switched-off ones, and gives every new therapist a single session at ₹0 until a
 * price is approved; it refuses an order for either. Only for what is sold: a session of a plan
 * that is already paid, and the free assessment, don't come through here.
 */
export const isSold = (plan) => Boolean(plan) && plan.is_active !== false && Number(plan.price) > 0;
