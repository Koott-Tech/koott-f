// The session cookie the mock backend sets, as koott-b does (story 10.2, AD-12):
//   koott_session=<token>; Path=/; HttpOnly; SameSite=Lax[; Max-Age=…]
// Max-Age is the session's life with "Remember me" on (30 days for a client, 12 hours
// for every other role); with it off there is none, so it ends with the browser.
// No Secure (a laptop runs on http) and no Domain (host-only), as koott-b answers locally.
//
// The token is JWT-shaped (alg none); its payload carries the user the login
// answered, so GET /auth/profile answers exactly who signed in. The mock never
// writes it anywhere but the cookie, and koott-f never sees it.

export const SESSION_COOKIE = 'koott_session';
export const CLIENT_MAX_AGE = 30 * 24 * 60 * 60;
export const STAFF_MAX_AGE = 12 * 60 * 60;

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

/** The session token for a user. */
export const sessionToken = (user) =>
  `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: user.id, role: user.role, exp: 4102444800, user })}.e2e`;

/** The user a session token was issued for, or null. */
export function userOfToken(token) {
  try {
    const [, payload] = String(token || '').split('.');
    const p = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return p && p.user && p.user.id ? p.user : null;
  } catch {
    return null;
  }
}

/**
 * The domain of the session cookie, as a login sets it: none (host-only), or, in the suite of two
 * addresses (story 8.1), the domain of the address under test. That suite names it here.
 */
export const cookieDomain = () => process.env.E2E_COOKIE_DOMAIN || '';
const domainPart = () => (cookieDomain() ? [`Domain=${cookieDomain()}`] : []);

/** Max-Age for a role with "Remember me" on. */
export const maxAgeFor = (role) => (role === 'client' ? CLIENT_MAX_AGE : STAFF_MAX_AGE);

/** The Set-Cookie value a login answers with. */
export function sessionSetCookie(user, { remember = true } = {}) {
  const parts = [`${SESSION_COOKIE}=${sessionToken(user)}`, ...domainPart(), 'Path=/', 'HttpOnly', 'SameSite=Lax'];
  if (remember) parts.push(`Max-Age=${maxAgeFor(user.role)}`);
  return parts.join('; ');
}

/** The Set-Cookie value logout answers with (clears it). */
export const clearSessionCookie = () => [`${SESSION_COOKIE}=`, ...domainPart(), 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'].join('; ');

/** A cookie's value from a request's headers (cookie header), or null. */
export function cookieFrom(headers = {}, name = SESSION_COOKIE) {
  const raw = headers.cookie || headers.Cookie || '';
  for (const part of String(raw).split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=') || null;
  }
  return null;
}

/**
 * The signed-in user of a request: the cookie first, then `Authorization: Bearer`
 * (koott-b still takes it from tests and scripts); null when there is none, or the
 * token was revoked by logout (ctx.state.revoked).
 */
export function sessionUserOf(ctx) {
  const headers = ctx.headers || {};
  const bearer = String(headers.authorization || '').replace(/^Bearer\s+/i, '') || null;
  const token = cookieFrom(headers) || bearer;
  if (!token) return { token: null, user: null };
  if (ctx.state?.revoked?.has(token)) return { token, user: null };
  return { token, user: userOfToken(token) };
}
