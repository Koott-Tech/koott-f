/**
 * Redaction for log lines (AD-21; SB-14). Pure functions, no pino, so either half
 * of lib/observability can use them.
 *
 * - A key that names personal data or a secret keeps its place and its value reads
 *   `[redacted]`, at any depth.
 * - A string has every email address, phone number, Bearer token and JWT in it
 *   replaced by `[redacted]`.
 */

export const REDACTED = '[redacted]';

// Keys whose values never reach a log line: secrets, contact details, names and
// request bodies. Matched against the whole key, case-insensitive.
const SENSITIVE_KEY = new RegExp(
  '^(?:' + [
    '.*pass(?:word|wd)?.*', '.*secret.*', '.*token.*', '.*api_?key.*',
    'authori[sz]ation', 'cookies?', 'set-cookie', 'x-koott-relay',
    '.*otp.*', '.*phone.*', '.*mobile.*', 'contact(?:_?number)?', 'whatsapp',
    '.*e-?mail.*',
    'name', '(?:first|last|full|middle|display|client|user|patient|guardian|parent|child)_?name',
    'username', 'address', 'dob', 'date_?of_?birth',
    'body', 'raw_?body', 'request_?body', 'payload', 'form(?:_?data)?',
    'card(?:_?number)?', 'cvv', 'account_?number', 'ifsc', 'upi(?:_?id)?',
  ].join('|') + ')$',
  'i',
);

const JWT = /\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]*/g;
const BEARER = /\bBearer\s+[^\s,;"'<>]+/gi;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
// 10 to 15 digits, optionally led by + and split by single spaces or dashes; not part
// of a longer word, path or number with a dot (stack positions are short anyway).
const PHONE = /(?<![\w.:/])\+?\d(?:[ -]?\d){9,14}(?![\w])/g;

export const isSensitiveKey = (key) => SENSITIVE_KEY.test(String(key));

/** A string with emails, phone numbers, Bearer tokens and JWTs taken out. */
export function scrub(text) {
  if (typeof text !== 'string' || !text) return text;
  return text
    .replace(JWT, REDACTED)
    .replace(BEARER, REDACTED)
    .replace(EMAIL, REDACTED)
    .replace(PHONE, REDACTED);
}

/** A copy of `value` with sensitive keys and personal data in strings redacted. */
export function redact(value, depth = 0, seen = new WeakSet()) {
  if (typeof value === 'string') return scrub(value);
  if (value === null || typeof value !== 'object') return value;
  if (depth > 8) return REDACTED;
  if (seen.has(value)) return '[circular]';
  seen.add(value);
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1, seen));
  if (value instanceof Error) {
    return { name: value.name, message: scrub(value.message), stack: scrub(value.stack) };
  }
  const out = {};
  for (const [key, v] of Object.entries(value)) {
    out[key] = isSensitiveKey(key) && v !== undefined && v !== null ? REDACTED : redact(v, depth + 1, seen);
  }
  return out;
}
