import {
  QUALIFICATION, groupOf, matchesQualifications, qualificationOptions, qualificationValues, qualificationsOf,
} from '../qualifications';
import { matchesFilters } from '../therapistFilters';
import { toListCard } from '../../therapistCards';

// D5.1 (F2): the Expertise pane, Role and Degree, from koott-b's `qualifications` (D0.1).

const card = (roles, degrees, over = {}) => ({ qualifications: { roles, degrees }, languages: ['Malayalam'], ...over });
const PSYCHIATRIST = card(['Consultant Psychiatrist', 'Psychiatrist'], ['MBBS', 'MD', 'DPM']);
const CLINICAL = card(['Clinical Psychologist'], ['M.Phil', 'PhD'], { languages: ['English'] });
const NONE = card([], []);

describe('qualificationsOf (the card field)', () => {
  test('reads { roles, degrees }, trimmed; anything else is empty', () => {
    expect(qualificationsOf({ qualifications: { roles: [' Psychiatrist ', '', null], degrees: ['MD'] } }))
      .toEqual({ roles: ['Psychiatrist'], degrees: ['MD'] });
    expect(qualificationsOf({})).toEqual({ roles: [], degrees: [] });
    expect(qualificationsOf({ qualifications: null })).toEqual({ roles: [], degrees: [] });
    expect(qualificationsOf({ qualifications: { roles: 'Psychiatrist' } })).toEqual({ roles: [], degrees: [] });
  });
  test('toListCard carries it', () => {
    expect(toListCard({ id: 1, first_name: 'A', qualifications: { roles: ['Psychologist'], degrees: [] } }).qualifications)
      .toEqual({ roles: ['Psychologist'], degrees: [] });
    expect(toListCard({ id: 1, first_name: 'A' }).qualifications).toEqual({ roles: [], degrees: [] });
  });
});

describe('values', () => {
  test('each value names its group; spellings of one degree are one value', () => {
    expect(qualificationValues(CLINICAL)).toEqual(['role-clinical-psychologist', 'degree-mphil', 'degree-phd']);
    expect(qualificationValues(card([], ['M. Phil.', 'Ph.D']))).toEqual(['degree-mphil', 'degree-phd']);
    expect(groupOf('role-psychiatrist')).toBe('role');
    expect(groupOf('degree-md')).toBe('degree');
    expect(groupOf('anxiety')).toBeNull();
    expect(groupOf('role-')).toBeNull();
  });
});

describe('qualificationOptions (empty options hidden)', () => {
  test('only what some therapist has, Role then Degree, each in koott-b\'s order, unknown ones after A to Z', () => {
    const opts = qualificationOptions([CLINICAL, PSYCHIATRIST, NONE]);
    expect(opts.map((o) => [o.group, o.label])).toEqual([
      ['Role', 'Clinical Psychologist'],
      ['Role', 'Psychiatrist'],
      ['Role', 'Consultant Psychiatrist'],
      ['Degree', 'M.Phil'],
      ['Degree', 'PhD'],
      ['Degree', 'MBBS'],
      ['Degree', 'MD'],
      ['Degree', 'DPM'],
    ]);
    expect(opts.map((o) => o.value)).not.toContain('degree-dnb');
    expect(opts.map((o) => o.value)).not.toContain('role-counsellor');
  });
  test('a variant spelling shows koott-b\'s label once', () => {
    expect(qualificationOptions([card([], ['m.phil']), card([], ['M. Phil'])])).toEqual([{ value: 'degree-mphil', label: 'M.Phil', group: 'Degree' }]);
  });
  test('nobody has any: no options', () => {
    expect(qualificationOptions([NONE, {}])).toEqual([]);
    expect(qualificationOptions(undefined)).toEqual([]);
  });
});

describe('matchesQualifications: OR within a group, AND across groups', () => {
  test('nothing ticked: everyone', () => {
    expect(matchesQualifications(NONE, [])).toBe(true);
    expect(matchesQualifications(NONE, undefined)).toBe(true);
  });
  test('any ticked role', () => {
    const roles = ['role-psychiatrist', 'role-clinical-psychologist'];
    expect(matchesQualifications(PSYCHIATRIST, roles)).toBe(true);
    expect(matchesQualifications(CLINICAL, roles)).toBe(true);
    expect(matchesQualifications(NONE, roles)).toBe(false);
  });
  test('a role and a degree: both groups must match', () => {
    expect(matchesQualifications(CLINICAL, ['role-clinical-psychologist', 'degree-phd'])).toBe(true);
    expect(matchesQualifications(CLINICAL, ['role-clinical-psychologist', 'degree-md'])).toBe(false);
    expect(matchesQualifications(PSYCHIATRIST, ['role-clinical-psychologist', 'role-psychiatrist', 'degree-md', 'degree-phd'])).toBe(true);
  });
  test('a value outside both groups is ignored', () => {
    expect(matchesQualifications(NONE, ['anxiety'])).toBe(true);
  });
  test('in matchesFilters, AND with the other panes', () => {
    expect(matchesFilters(CLINICAL, { [QUALIFICATION]: ['degree-phd'], language: ['English'] })).toBe(true);
    expect(matchesFilters(CLINICAL, { [QUALIFICATION]: ['degree-phd'], language: ['Malayalam'] })).toBe(false);
    expect(matchesFilters(PSYCHIATRIST, { [QUALIFICATION]: ['degree-phd'], language: ['Malayalam'] })).toBe(false);
  });
});
