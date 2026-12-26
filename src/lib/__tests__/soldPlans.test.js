import fs from 'node:fs';
import path from 'node:path';
import { isSold } from '../soldPlans';

test.each([[1200, true], ['1200.00', true], [0, false], ['0.00', false], [null, false], [undefined, false], ['', false], [-1, false]])('price %p: sold %p', (price, sold) => {
  expect(isSold({ price })).toBe(sold);
});

test('switched off, or no plan at all: not sold', () => {
  expect(isSold({ price: 1200, is_active: false })).toBe(false);
  expect(isSold(null)).toBe(false);
});

// What is free or paid already must never pass through this rule: the assessments, and a client's own packages.
test('only the three places that sell a therapist’s plans ask it', () => {
  const src = path.join(__dirname, '../..');
  const users = fs.readdirSync(src, { recursive: true }).map(String)
    .filter((f) => /\.(jsx?|tsx?)$/.test(f) && !f.includes('__tests__') && fs.readFileSync(path.join(src, f), 'utf8').includes('lib/soldPlans'));
  expect(users.sort()).toEqual(['app/online-child-psychologist/[slug]/page.js', 'components/TherapistProfile.jsx', 'lib/bookingData.js']);
});
