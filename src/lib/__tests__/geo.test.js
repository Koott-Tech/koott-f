/** @jest-environment node */
// Story 1.3, criterion 4 (AD-4): country and city from CloudFront's or Vercel's headers.
import fs from 'node:fs';
import path from 'node:path';
import { GET } from '@/app/api/geo/route';
import { visitorPlace } from '@/lib/geo';

const CLOUDFRONT = { 'CloudFront-Viewer-Country': 'IN', 'CloudFront-Viewer-City': 'Kochi' };
const VERCEL = { 'x-vercel-ip-country': 'AE', 'x-vercel-ip-city': 'Dubai' };
const place = (headers) => visitorPlace(new Headers(headers));

describe('lib/geo visitorPlace', () => {
  it('answers from whichever host sent headers, and nulls for neither', () => {
    expect(place(CLOUDFRONT)).toEqual({ country: 'IN', city: 'Kochi' });
    expect(place(VERCEL)).toEqual({ country: 'AE', city: 'Dubai' });
    expect(place({})).toEqual({ country: null, city: null });
  });

  it('takes CloudFront over Vercel, and never fills one from the other', () => {
    expect(place({ ...VERCEL, ...CLOUDFRONT })).toEqual({ country: 'IN', city: 'Kochi' });
    expect(place({ ...VERCEL, 'CloudFront-Viewer-Country': 'IN' })).toEqual({ country: 'IN', city: null });
    expect(place({ ...VERCEL, 'CloudFront-Viewer-City': 'Kochi' })).toEqual({ country: null, city: 'Kochi' });
    expect(place({ ...VERCEL, 'CloudFront-Viewer-Country': 'not a code' })).toEqual({ country: null, city: null });
  });

  it('reads a percent-encoded city, and drops what is not a place name', () => {
    expect(place({ 'cloudfront-viewer-country': 'de', 'cloudfront-viewer-city': 'M%C3%BCnchen' })).toEqual({ country: 'DE', city: 'München' });
    expect(place({ 'x-vercel-ip-city': 'S%C3%A3o%20Paulo' }).city).toBe('São Paulo');
    // Malayalam writes vowels as marks on the letter before them.
    expect(place({ 'cloudfront-viewer-city': encodeURIComponent('കൊച്ചി') }).city).toBe('കൊച്ചി');
    expect(place({ 'x-vercel-ip-city': '<script>' }).city).toBeNull();
    expect(place({ 'x-vercel-ip-city': 'a'.repeat(61) }).city).toBeNull();
    expect(place({ 'x-vercel-ip-city': '100%' }).city).toBeNull();
  });
});

it('GET /api/geo answers it, uncached, with no address of the visitor', async () => {
  const res = GET(new Request('http://localhost/api/geo', { headers: { ...CLOUDFRONT, 'CloudFront-Viewer-Address': '198.51.100.10:46532' } }));
  expect(res.headers.get('cache-control')).toBe('private, no-store');
  expect(await res.json()).toEqual({ country: 'IN', city: 'Kochi' });
});

it('no other file reads a host\'s location headers (AD-4)', () => {
  const src = path.resolve(__dirname, '../..');
  const readers = fs.readdirSync(src, { recursive: true })
    .filter((f) => /\.(js|jsx|ts|tsx|mjs)$/.test(f) && !f.includes('__tests__'))
    .filter((f) => /x-vercel-|cloudfront-viewer-/i.test(fs.readFileSync(path.join(src, f), 'utf8')));
  expect(readers).toEqual([path.join('lib', 'geo.js')]);
});
