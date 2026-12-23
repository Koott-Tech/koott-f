/**
 * The visitor behind a request that koott-f passes on to koott-b (the forms under app/api, the
 * old payment route), so koott-b limits each visitor and not this Next server (spine, Client IP;
 * stories 13.3 and 12.2).
 *
 * It is the X-Forwarded-For the request arrived with, unchanged, or null. lib/api/config
 * (relayCallHeaders) sends it, with the secret that makes koott-b believe it and only with that
 * secret. koott-b's `utils/clientIp` reads the visitor from it (TRUST_PROXY_HOPS), so a forged
 * first hop changes nothing.
 *
 * @param {Request} request  the request the route handler received
 * @returns {{ forwardedFor: string | null }}
 */
export const visitorOf = (request) => ({ forwardedFor: request.headers.get('x-forwarded-for') });
