/** The beta's shared password (SITE_PASSWORD), for the site under check alone: a redirect can lead anywhere. */
export function passwordFor(url, base, password = process.env.SITE_PASSWORD) {
  const { origin, protocol, hostname } = new URL(url);
  const safe = protocol === 'https:' || ['localhost', '127.0.0.1'].includes(hostname);
  if (!password || !safe || origin !== new URL(base).origin) return {};
  return { authorization: `Basic ${Buffer.from(`check:${password}`).toString('base64')}` };
}
