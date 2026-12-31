/**
 * Reading what the visitor (or the phone's autofill) put in the booking sheet's number
 * box, and what koott-b says after too many tries. Plain functions, no React.
 */

const LOCK_MINUTES = 10; // koott-b's code life: a new code can be asked for once it is over

const maxDigits = (country) => (country === 'IN' ? 10 : 14);

/**
 * The number without its country code. Autofill (autocomplete="tel") gives the whole
 * number: "+91" and the ten digits, or a "0" and the ten digits. A "+" with another listed country's code
 * picks that country. `countries` is DIAL_COUNTRIES ([iso, dial, flag]).
 *
 * @returns {{ country: string, phone: string }}
 */
export function parseTypedNumber(text, country, countries) {
  const raw = String(text || '').trim();
  let digits = raw.replace(/\D/g, '');
  if (raw.startsWith('+')) {
    const own = countries.find(([iso]) => iso === country);
    const hit = [own, ...[...countries].sort((a, b) => b[1].length - a[1].length)]
      .find((c) => c && digits.startsWith(c[1].slice(1)));
    if (hit) return { country: hit[0], phone: digits.slice(hit[1].length - 1).slice(0, maxDigits(hit[0])) };
  }
  if (country === 'IN') {
    if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
    else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  }
  return { country, phone: digits.slice(0, maxDigits(country)) };
}

/**
 * Too many wrong tries, or too many codes asked for: how long to wait, as words for
 * "Ask for a new code in …"; null for any other answer. koott-b sends no code for it, only
 * its words ("Too many wrong attempts…", "Too many codes were requested… in an hour").
 */
export function lockedFor(error) {
  const text = String(error?.message || '');
  if (!/too many/i.test(text)) return null;
  if (/an hour/i.test(text)) return 'an hour';
  const said = Number(text.match(/(\d+) minute/i)?.[1]) || Math.ceil(Number(error?.retryAfter || 0) / 60) || LOCK_MINUTES;
  return `${said} minute${said === 1 ? '' : 's'}`;
}
