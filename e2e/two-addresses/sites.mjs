// The two addresses of the local suite (story 8.1): made-up names under .localhost, which every
// browser takes to this computer. SITE_ADDRESSES is written as in production.
export const PORT = 3950;
export const MAIN = { role: 'main', site: `http://www.koott.localhost:${PORT}`, api: 'http://api.koott.localhost:5999', cookie: 'koott.localhost' };
export const PORTAL = { role: 'portal', site: `http://mykoott.localhost:${PORT}`, api: 'http://api.mykoott.localhost:5999', cookie: 'mykoott.localhost' };
export const SITE_ADDRESSES = [MAIN, PORTAL].map((s) => [s.role, s.site, s.api, s.cookie].join(' ')).join(', ');
/** A fixed test value, not a secret. */
export const SITE_CALL_SECRET = 'e2e-two-addresses-made-up-value-0001';
