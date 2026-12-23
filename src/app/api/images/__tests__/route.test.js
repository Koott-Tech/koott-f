/** @jest-environment node */
// Story 1.3: /api/images reads koott-b's address when it is asked, not when it was built, and
// answers what koott-b answers.
import http from 'node:http';
import { GET, HEAD } from '../[[...path]]/route.js';

const ENV = { ...process.env };
const PNG = Buffer.from('89504e470d0a1a0a', 'hex');
let seen;
let servers;

/** A stand-in koott-b on its own port; `answer` is (req, res) => void. */
async function koottB(answer) {
  const server = http.createServer((req, res) => { seen.push(req); answer(req, res); });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  servers.push(server);
  return `http://127.0.0.1:${server.address().port}/api`;
}
const png = (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'image/png', 'Content-Length': PNG.length, 'Cache-Control': 'public, max-age=86400', ETag: '"p1"', 'Set-Cookie': 'x=1', 'X-Powered-By': 'test',
  });
  res.end(req.method === 'HEAD' ? undefined : PNG);
};
const ask = (path, init) => (init?.method === 'HEAD' ? HEAD : GET)(new Request(`http://localhost:3000${path}`, init));

beforeEach(() => {
  seen = [];
  servers = [];
  process.env = { ...ENV, NEXT_PUBLIC_API_URL: 'http://127.0.0.1:1/api' };
});
afterEach(async () => {
  process.env = { ...ENV };
  await Promise.all(servers.map((s) => new Promise((r) => { s.closeAllConnections(); s.close(r); })));
});

it('asks the address the server has now: API_INTERNAL_URL, and a changed one at once', async () => {
  process.env.API_INTERNAL_URL = await koottB(png);
  const res = await ask('/api/images/profile-pictures/a%20b.png?w=200');
  expect(res.status).toBe(200);
  expect(Buffer.from(await res.arrayBuffer())).toEqual(PNG);
  expect(seen[0].url).toBe('/api/images/profile-pictures/a%20b.png?w=200');

  process.env.API_INTERNAL_URL = await koottB((_req, r) => { r.writeHead(404); r.end(); });
  expect((await ask('/api/images/profile-pictures/a.png')).status).toBe(404);
  expect(seen).toHaveLength(2);
});

it('the public address when there is no internal one', async () => {
  process.env.NEXT_PUBLIC_API_URL = await koottB(png);
  expect((await ask('/api/images/blog-images/x.png')).status).toBe(200);
});

it('hands on the picture\'s type, size and cache time, and no cookie or other header', async () => {
  process.env.API_INTERNAL_URL = await koottB(png);
  const res = await ask('/api/images/blog-images/x.png');
  expect(Object.fromEntries(res.headers)).toEqual({
    'content-type': 'image/png', 'content-length': '8', 'cache-control': 'public, max-age=86400', etag: '"p1"',
  });
  const head = await ask('/api/images/blog-images/x.png', { method: 'HEAD' });
  expect(seen[1].method).toBe('HEAD');
  expect(head.headers.get('content-length')).toBe('8');
  expect(await head.text()).toBe('');
});

it('hands on koott-b\'s policy (a script inside an SVG), part of a file, and its download name', async () => {
  const sent = {
    'content-type': 'image/svg+xml', 'content-security-policy': "default-src 'none'", 'content-range': 'bytes 0-7/90',
    'accept-ranges': 'bytes', 'content-disposition': 'attachment; filename="a.svg"',
  };
  process.env.API_INTERNAL_URL = await koottB((_req, res) => { res.writeHead(206, sent); res.end(PNG); });
  const res = await ask('/api/images/blog-images/a.svg', { headers: { range: 'bytes=0-7' } });
  expect(res.status).toBe(206);
  expect(Object.fromEntries(res.headers)).toMatchObject(sent);
  expect(seen[0].headers.range).toBe('bytes=0-7');
});

it('an iPhone asks for a sound in parts: Range and If-Range go on, 206 and 416 come back with their lengths (story 8.3)', async () => {
  process.env.API_INTERNAL_URL = await koottB((req, res) => {
    if (req.headers.range === 'bytes=90-') {
      res.writeHead(416, { 'Content-Range': 'bytes */8', 'Accept-Ranges': 'bytes', 'Content-Length': 0 });
      res.end();
      return;
    }
    res.writeHead(206, { 'Content-Type': 'audio/mpeg', 'Content-Range': 'bytes 0-1/8', 'Accept-Ranges': 'bytes', 'Content-Length': 2 });
    res.end(PNG.subarray(0, 2));
  });
  const part = await ask('/api/images/static-files/site/a.mp3', { headers: { range: 'bytes=0-1', 'if-range': '"p1"' } });
  expect(seen[0].headers).toMatchObject({ range: 'bytes=0-1', 'if-range': '"p1"' });
  expect(part.status).toBe(206);
  expect(Object.fromEntries(part.headers)).toEqual({ 'content-type': 'audio/mpeg', 'content-range': 'bytes 0-1/8', 'accept-ranges': 'bytes', 'content-length': '2' });
  expect(Buffer.from(await part.arrayBuffer())).toEqual(PNG.subarray(0, 2));

  const past = await ask('/api/images/static-files/site/a.mp3', { headers: { range: 'bytes=90-' } });
  expect(past.status).toBe(416);
  expect(Object.fromEntries(past.headers)).toEqual({ 'content-range': 'bytes */8', 'accept-ranges': 'bytes', 'content-length': '0' });
});

it('sends what koott-b counts visitors by, never a cookie or a login', async () => {
  process.env.API_INTERNAL_URL = await koottB(png);
  await ask('/api/images/blog-images/x.png', {
    headers: { 'user-agent': 'a-browser', 'x-forwarded-for': '198.51.100.7', cookie: 'koott_session=s', authorization: 'Bearer t' },
  });
  expect(seen[0].headers).toMatchObject({ 'user-agent': 'a-browser', 'x-forwarded-for': '198.51.100.7', 'accept-encoding': 'identity' });
  expect(seen[0].headers).not.toHaveProperty('cookie');
  expect(seen[0].headers).not.toHaveProperty('authorization');
});

it('a visitor who already has the picture gets a 304', async () => {
  // As Express decides it: a request that says no-cache always gets the whole file.
  process.env.API_INTERNAL_URL = await koottB((req, res) => {
    const has = req.headers['if-none-match'] === '"p1"' && !/no-cache/.test(req.headers['cache-control'] || '');
    if (has) { res.writeHead(304, { ETag: '"p1"' }); res.end(); } else png(req, res);
  });
  expect((await ask('/api/images/blog-images/x.png', { headers: { 'if-none-match': '"p1"' } })).status).toBe(304);
  expect((await ask('/api/images/blog-images/x.png', { headers: { 'if-none-match': '"old"' } })).status).toBe(200);
});

describe('koott-b is slow', () => {
  beforeEach(() => { jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] }); });
  afterEach(() => { jest.useRealTimers(); });

  it('no answer in 30 seconds: 502', async () => {
    process.env.API_INTERNAL_URL = await koottB(() => { jest.advanceTimersByTime(30000); });
    expect((await ask('/api/images/blog-images/x.png')).status).toBe(502);
  });

  it('an answer that takes longer to arrive is not cut off', async () => {
    let finish;
    process.env.API_INTERNAL_URL = await koottB((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/pdf' });
      res.write('first ');
      finish = () => res.end('last');
    });
    const res = await ask('/api/images/event-materials/x.pdf');
    jest.advanceTimersByTime(120000);
    finish();
    expect(await res.text()).toBe('first last');
  });
});

it('hands on koott-b\'s 308 for a private bucket and does not follow it', async () => {
  process.env.API_INTERNAL_URL = await koottB((_req, res) => {
    res.writeHead(308, { Location: '/api/files/manual-bookings/p.png', 'Cache-Control': 'private, no-store' });
    res.end();
  });
  const res = await ask('/api/images/manual-bookings/p.png');
  expect(res.status).toBe(308);
  expect(res.headers.get('location')).toBe('/api/files/manual-bookings/p.png');
  expect(res.headers.get('cache-control')).toBe('private, no-store');
  expect(seen).toHaveLength(1);
});

it('cannot be climbed out of', async () => {
  process.env.API_INTERNAL_URL = await koottB(png);
  for (const p of ['/api/images/%2e%2e/auth/profile', '/api/images/x/%2E%2e/../../auth/profile', '/api/images/..\\auth\\profile']) {
    expect((await ask(p)).status).toBe(404);
  }
  expect(seen).toHaveLength(0);
});

it('koott-b down: 502, not kept by a cache', async () => {
  process.env.API_INTERNAL_URL = 'http://127.0.0.1:1/api';
  const res = await ask('/api/images/blog-images/x.png');
  expect(res.status).toBe(502);
  expect(res.headers.get('cache-control')).toBe('no-store');
});
