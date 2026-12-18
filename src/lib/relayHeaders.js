/**
 * The headers a koott-f form relay (app/api/contact, app/api/events/workshop-register)
 * sends koott-b, so koott-b limits each visitor and not this Next server (spine,
 * Client IP; stories 13.3 and 12.2).
 *
 * With CONTACT_RELAY_SECRET (server-only) set: `x-koott-relay` with the secret, and the
 * X-Forwarded-For this request arrived with, unchanged. koott-b's `utils/clientIp`
 * reads the visitor from it (TRUST_PROXY_HOPS), so a forged first hop changes nothing.
 * Without the secret: no headers, and koott-b keys on this server's own address.
 *
 * Route handlers only: the secret is read from process.env on the server and never
 * logged or sent anywhere but koott-b.
 *
 * @param {Request} request  the request the route handler received
 * @returns {Record<string, string>}
 */
export function relayHeaders(request) {
  const secret = process.env.CONTACT_RELAY_SECRET;
  if (!secret) return {};
  const forwardedFor = request.headers.get('x-forwarded-for');
  return { 'x-koott-relay': secret, ...(forwardedFor ? { 'X-Forwarded-For': forwardedFor } : {}) };
}
