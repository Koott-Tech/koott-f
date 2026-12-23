/** ₹1,800, or −₹700: the minus as the finance dashboard writes its net profit. */
export const signedRupees = (n) => `${n < 0 ? '−' : ''}₹${Math.abs(n).toLocaleString('en-IN')}`;
