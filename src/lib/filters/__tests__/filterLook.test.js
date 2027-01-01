import { EXPERTISE_LOOK, FALLBACK_ICON, dress } from '../filterLook';

it('an expertise Figma drew only as a condition takes that icon; one never drawn, the clover', () => {
  const icons = dress([
    { value: 'ocd', label: 'OCD' }, { value: 'trauma', label: 'Trauma' }, { value: 'overthinking', label: 'Overthinking' },
    { value: 'sleep-disorders', label: 'Sleep disorders' },
  ], EXPERTISE_LOOK, { fallbackIcon: FALLBACK_ICON }).map((o) => [o.value, o.icon.replace(/.*icon-|\.svg/g, '')]);
  expect(icons).toEqual([['sleep-disorders', 'sleep'], ['ocd', 'ocd'], ['trauma', 'trauma'], ['overthinking', 'all-therapists']]);
});

it('no icons where none are drawn (Approaches)', () => {
  expect(dress([{ value: 'x', label: 'Trauma-focused' }], [])[0].icon).toBeUndefined();
});
