/** @jest-environment node */
/**
 * koott-f's /api/files/<bucket>/<key> (story 11.2, requirement 7; SB-10, AD-17):
 * a 307 to koott-b's GET /api/files/<bucket>/<key> on the API origin, never cached,
 * with nothing of the file and no storage URL. A stored /api/images/<private bucket>/…
 * link arrives here through koott-b's 308, so old and new links open the same way.
 */
import { GET } from '../[bucket]/[...key]/route.js';
import { fileEndpointUrl } from '../../../../lib/api/config';

const ENV = { ...process.env };

const call = (bucket, key) =>
  GET(new Request(`http://localhost/api/files/${bucket}/${[].concat(key).join('/')}`), {
    params: Promise.resolve({ bucket, key: [].concat(key) }),
  });

beforeEach(() => {
  process.env = { ...ENV, NEXT_PUBLIC_API_URL: 'https://api.koott.test/api' };
});
afterAll(() => { process.env = ENV; });

describe('GET /api/files/:bucket/:key', () => {
  it('a session attachment: 307 to koott-b, private, no-store', async () => {
    const res = await call('session-attachments', '7c0e-1.pdf');
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://api.koott.test/api/files/session-attachments/7c0e-1.pdf');
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(await res.text()).toBe('');
  });

  it('a payment proof: the same', async () => {
    const res = await call('manual-bookings', 'a b.png');
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://api.koott.test/api/files/manual-bookings/a%20b.png');
  });

  it('goes only to the API origin, never to storage', async () => {
    const res = await call('session-attachments', ['x', 'y.png']);
    const to = new URL(res.headers.get('location'));
    expect(to.origin).toBe('https://api.koott.test');
    expect(to.pathname).toBe('/api/files/session-attachments/x/y.png');
    expect(res.headers.get('location')).not.toMatch(/supabase|storage\/v1/);
  });

  it('a name that cannot be a bucket or key: 404, no redirect', async () => {
    for (const [b, k] of [['..', 'x.png'], ['Session_Attachments', 'x.png'], ['session-attachments', '..'], ['session-attachments', ['a', '']]]) {
      const res = await call(b, k);
      expect(res.status).toBe(404);
      expect(res.headers.get('location')).toBeNull();
      expect(res.headers.get('cache-control')).toBe('private, no-store');
    }
  });

  it('fileEndpointUrl encodes each part and refuses climbing', () => {
    expect(fileEndpointUrl('manual-bookings', 'r/../x')).toBe('https://api.koott.test/api/files/manual-bookings/r%2F..%2Fx');
    expect(fileEndpointUrl('manual-bookings', ['..', 'x'])).toBeNull();
    expect(fileEndpointUrl('', 'x')).toBeNull();
  });
});
