// Private files, as koott-b answers them after story 11.2 (SB-10, AD-17):
//   openFile()        GET /files/:bucket/:key  → 401 signed out, 404 another bucket,
//                     403 a role not allowed, else 302 to a signed link; private, no-store.
//                     The link points at the mock server itself (server.mjs answers it
//                     with SIGNED_FILE_PNG): Playwright does not route the target of a
//                     redirect it fulfilled, so a made-up storage host would not resolve.
//                     Each opening is kept in ctx.state.fileOpenings (koott-b's audit).
//   proxyToFiles()    GET /images/<session-attachments|manual-bookings>/:key → 308 to
//                     /api/files/<bucket>/<key> (relative), no file, private, no-store:
//                     how a link stored before 11.2 still opens.
//   e2ePicture()      GET /images/static-files/e2e.png → that PNG, the one public picture here
//                     (npm run check:image, story 1.3). Others stay unmocked, as before.

import fs from 'node:fs';
import { sessionUserOf } from '../session.mjs';

/** Where the mock's signed links live (mock/server.mjs answers them): MOCK_ORIGIN in api.mjs. */
export const SIGNED_ORIGIN = 'http://127.0.0.1:5999';
export const SIGNED_PATH = '/storage/v1/object/sign/';

/** A 1×1 PNG: what a signed link answers in the mock. */
export const SIGNED_FILE_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

export const FILE_ROLES = {
  'session-attachments': ['psychologist', 'admin', 'superadmin', 'operations'],
  'manual-bookings': ['finance', 'admin', 'superadmin', 'operations'],
};

const NO_STORE = { 'Cache-Control': 'private, no-store' };

/** The signed link the mock's koott-b hands out for a file. */
export const signedLink = (bucket, key) =>
  `${SIGNED_ORIGIN}${SIGNED_PATH}${bucket}/${encodeURIComponent(key)}?token=e2e-signed`;

/** GET /files/:bucket/:key */
export function openFile(ctx) {
  const { bucket, key } = ctx.params;
  const { user } = sessionUserOf(ctx);
  if (!user) return ctx.raw(401, { success: false, code: 'UNAUTHORIZED', message: 'Access token required' }, NO_STORE);
  const roles = FILE_ROLES[bucket];
  if (!roles) return ctx.raw(404, { success: false, code: 'NOT_FOUND', message: 'File not found.' }, NO_STORE);
  if (!roles.includes(user.role)) {
    return ctx.raw(403, { success: false, code: 'FORBIDDEN', message: 'You do not have access to this file.' }, NO_STORE);
  }
  ctx.state.fileOpenings = ctx.state.fileOpenings || [];
  ctx.state.fileOpenings.push({ bucket, key, by: user.role });
  return ctx.raw(302, null, { Location: signedLink(bucket, key), ...NO_STORE });
}

/** GET /images/session-attachments/:key and /images/manual-bookings/:key */
export const proxyToFiles = (bucket) => (ctx) =>
  ctx.raw(308, null, { Location: `/api/files/${bucket}/${encodeURIComponent(ctx.params.key)}`, ...NO_STORE });

/** Any voice intro staff uploaded (3.13), on the site's own address (8.3): the placeholder clip. */
export const voiceClip = (ctx) =>
  ctx.raw(200, fs.readFileSync(new URL('../../../../public/audio/voice-placeholder.m4a', import.meta.url)), { 'Content-Type': 'audio/mp4', 'Cache-Control': 'public, max-age=3600' });

/** GET /images/static-files/e2e.png */
export const e2ePicture = (ctx) =>
  ctx.raw(200, SIGNED_FILE_PNG, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' });
