import { forgetSearches, rememberSearch, searchFor, stillApplied, withoutSearch } from '../searchedFor';

beforeEach(forgetSearches);

test('a search is found again by its filters, in any order; typed words always are one', () => {
  rememberSearch({ condition: ['anxiety'] }, '', { text: 'Anxiety', title: 'Therapists for anxiety', applied: { condition: ['anxiety'] } });
  expect(searchFor({ condition: ['anxiety'] }, '').title).toBe('Therapists for anxiety');
  expect(searchFor({ condition: ['ocd'] }, '')).toBeNull();
  expect(searchFor({}, 'meera')).toMatchObject({ text: 'meera', title: 'Therapists for “meera”' });
  rememberSearch({ condition: ['anxiety'] }, '', null);
  expect(searchFor({ condition: ['anxiety'] }, '')).toBeNull();
});

test('what is left of a search, and the filters without it', () => {
  const asked = { type: ['psychiatrists'], availability: ['today'] };
  expect(stillApplied(asked, { type: ['psychiatrists'], availability: ['today'], language: ['Tamil'] }).same).toBe(true);
  expect(stillApplied(asked, { availability: ['today'] })).toEqual({ same: false, applied: { availability: ['today'] } });
  expect(withoutSearch({ ...asked, language: ['Tamil'] }, asked)).toEqual({ language: ['Tamil'] });
});
