/** Story 6.3 requirement 3: the careers page's team chips. */
import { TEAMS, filterJobs, jobTags, parseTeam, teamHref, teamLabel } from '../careers/teams';

const JOBS = [
  { slug: 'a', team: 'clinical' }, { slug: 'b', team: 'care' }, { slug: 'c', team: 'builders' }, { slug: 'd', team: null }, { slug: 'e' },
];

test('the chips, in Figma’s order', () => {
  expect(TEAMS.map((t) => t.label)).toEqual(['Clinical', 'Care team', 'Builders']);
});

test('?team= : a known team, else All (null)', () => {
  expect(parseTeam('clinical')).toBe('clinical');
  expect(parseTeam(['care', 'builders'])).toBe('care');
  for (const v of [undefined, '', 'CLINICAL', 'all', 'x', null, 3]) expect(parseTeam(v)).toBeNull();
});

test('All shows every job; a team only its own; a job with no team only under All', () => {
  expect(filterJobs(JOBS, null).map((j) => j.slug)).toEqual(['a', 'b', 'c', 'd', 'e']);
  expect(filterJobs(JOBS, 'clinical').map((j) => j.slug)).toEqual(['a']);
  expect(filterJobs(JOBS, 'care').map((j) => j.slug)).toEqual(['b']);
  expect(filterJobs(JOBS, 'builders').map((j) => j.slug)).toEqual(['c']);
  expect(filterJobs(undefined, 'care')).toEqual([]);
});

test('addresses: All is the bare /jobs', () => {
  expect(teamHref(null)).toBe('/jobs');
  expect(teamHref('care')).toBe('/jobs?team=care');
  expect(teamLabel('care')).toBe('Care team');
  expect(teamLabel(null)).toBeNull();
});

test('a job’s tags: team, type, place; nothing made up', () => {
  expect(jobTags({ team: 'care', employment_type: 'full_time', location: 'Kochi' })).toEqual([
    { label: 'Care team', tone: 'team' }, { label: 'Full-time', tone: 'plain' }, { label: 'Kochi', tone: 'plain' },
  ]);
  expect(jobTags({ team: null, employment_type: 'Part-time', location: '' })).toEqual([{ label: 'Part-time', tone: 'plain' }]);
  expect(jobTags({})).toEqual([]);
});
