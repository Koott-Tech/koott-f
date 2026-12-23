/**
 * koott-b's public pictures on the site's own address: /api/images/<bucket>/<key>
 * (src/app/api/images). next/image reads them there, and so do stored relative links.
 *
 * This was a rewrite in next.config.mjs. Next writes a rewrite's target into the build, so
 * an image built in one place kept calling the address of that place. Here the address is
 * read per request (API_INTERNAL_URL, else NEXT_PUBLIC_API_URL), so the server that runs
 * reaches the API beside it (story 1.3).
 *
 * koott-b answers as before: the file, the part of it that Range asks for (206, or 416: an iPhone plays no
 * sound or video without them), its 404 or 403, a 304, or the 308 that sends a
 * private bucket's old link to /api/files. A redirect is handed on, never followed. The
 * visitor's cookies are not sent, because koott-b reads none for a public picture.
 */

import { siteOfHost } from './config';
import { request } from './request';

/** What koott-b needs of the visitor's request: a cached copy's stamp, and who to rate-limit. */
const SENT = ['accept', 'if-none-match', 'if-modified-since', 'if-range', 'range', 'referer', 'user-agent', 'x-forwarded-for'];
/** What the visitor gets of koott-b's answer. Its policy is what stops a script inside an SVG. */
const RETURNED = [
  'accept-ranges', 'cache-control', 'content-disposition', 'content-range', 'content-security-policy',
  'content-type',
  'etag', 'last-modified', 'location', 'x-request-id',
];
const NO_BODY = new Set([204, 304]);
/** As long as the rewrite waited for koott-b to start answering. A large file may take longer to arrive. */
const TIMEOUT_MS = 30000;

const pick = (from: Headers, names: string[]): Record<string, string> =>
  Object.fromEntries(names.flatMap((n) => { const v = from.get(n); return v ? [[n, v]] : []; }));

/** GET or HEAD /api/images/… → koott-b's answer. */
export async function imageAnswer(req: Request): Promise<Response> {
  const { pathname, search } = new URL(req.url);
  // URL resolves an encoded `..` that Next's router leaves in place: /api/images/%2e%2e/auth
  // reaches this route and would ask koott-b for /api/auth.
  if (!/^\/api\/images(\/|$)/.test(pathname)) return new Response(null, { status: 404 });
  const late = new AbortController();
  const timer = setTimeout(() => late.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await request<Response>(`${pathname.slice('/api'.length)}${search}`, {
      profile: 'response',
      method: req.method,
      // Plain bytes: fetch would unpack a compressed answer and leave its length wrong. And
      // max-age=0, because fetch adds `no-cache` where there is no cache-control, and Express
      // then sends the whole file to a visitor who already has it.
      headers: { ...pick(req.headers, SENT), 'accept-encoding': 'identity', 'cache-control': 'max-age=0' },
      site: siteOfHost(req.headers.get('host')),
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.any([req.signal, late.signal]),
    });
  } catch {
    return new Response(null, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  } finally {
    clearTimeout(timer);
  }
  const headers = pick(res.headers, RETURNED);
  const length = res.headers.get('content-length');
  if (length && !res.headers.get('content-encoding')) headers['content-length'] = length;
  return new Response(NO_BODY.has(res.status) ? null : res.body, { status: res.status, headers });
}
