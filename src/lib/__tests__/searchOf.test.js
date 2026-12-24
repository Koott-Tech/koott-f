import { searchOf } from '../searchOf';

const AD = 'gclid=a.b-c&utm_campaign=two+words+%26+more';

test('everything goes along, a repeated name as often as it came', () => {
  expect(searchOf(new URLSearchParams(`${AD}&x=1&x=2`))).toBe(`?${AD}&x=1&x=2`);
  expect(searchOf({ gclid: 'a.b-c', utm_campaign: 'two words & more', x: ['1', '2'] })).toBe(`?${AD}&x=1&x=2`);
});

test('but what was used up, and nothing at all is no query', () => {
  expect(searchOf(new URLSearchParams(`doctor=9&${AD}`), ['doctor'])).toBe(`?${AD}`);
  expect([searchOf(new URLSearchParams('doctor=9'), ['doctor']), searchOf({}), searchOf(undefined)]).toEqual(['', '', '']);
});
