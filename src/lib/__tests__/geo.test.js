/** @jest-environment node */
// Story 1.3, criterion 4 (AD-4): the country from CloudFront's or Vercel's headers; never the city.
import fs from 'node:fs';
import path from 'node:path';
import { GET } from '@/app/api/geo/route';
import { visitorPlace } from '@/lib/geo';

const CLOUDFRONT = { 'CloudFront-Viewer-Country': 'IN', 'CloudFront-Viewer-City': 'Kochi' };
const VERCEL = { 'x-vercel-ip-country': 'AE', 'x-vercel-ip-city': 'Dubai' };
const place = (headers) => visitorPlace(new Headers(headers));

describe('lib/geo visitorPlace', () => {
  it('answers the country from whichever host sent it, null for neither, and never a city', () => {
    expect(place(CLOUDFRONT)).toEqual({ country: 'IN' });
    expect(place(VERCEL)).toEqual({ country: 'AE' });
    expect(place({ 'x-vercel-ip-city': 'Dubai' })).toEqual({ country: null });
    expect(place({})).toEqual({ country: null });
  });

  it('takes CloudFront over Vercel, also when CloudFront sent no code', () => {
    expect(place({ ...VERCEL, ...CLOUDFRONT })).toEqual({ country: 'IN' });
    expect(place({ ...VERCEL, 'CloudFront-Viewer-Country': 'not a code' })).toEqual({ country: null });
    expect(place({ 'cloudfront-viewer-country': 'de' })).toEqual({ country: 'DE' });
  });
});

it('GET /api/geo answers it, uncached, with no address of the visitor', async () => {
  const res = GET(new Request('http://localhost/api/geo', { headers: { ...CLOUDFRONT, 'CloudFront-Viewer-Address': '198.51.100.10:46532' } }));
  expect(res.headers.get('cache-control')).toBe('private, no-store');
  expect(await res.json()).toEqual({ country: 'IN' });
});

it('no other file reads a host\'s location headers (AD-4)', () => {
  const src = path.resolve(__dirname, '../..');
  const readers = fs.readdirSync(src, { recursive: true })
    .filter((f) => /\.(js|jsx|ts|tsx|mjs)$/.test(f) && !f.includes('__tests__'))
    .filter((f) => /x-vercel-|cloudfront-viewer-/i.test(fs.readFileSync(path.join(src, f), 'utf8')));
  expect(readers).toEqual([path.join('lib', 'geo.js')]);
});
