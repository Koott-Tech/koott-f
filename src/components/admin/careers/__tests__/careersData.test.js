const mockFetch = jest.fn();
jest.mock('../../../../lib/staffApi.js', () => ({ staffFetch: (...a) => mockFetch(...a) }));

import {
  CAREERS_LIMIT,
  careerConfirmText,
  careerEditPath,
  careerKind,
  careerNewPath,
  careerPublicPath,
  careersApi,
  experienceText,
  fetchCareers,
  filterCareers,
  findCareer,
  statusOf,
} from '../careersData';

const JOBS = [
  { id: 'j1', slug: 'child-psychologist', title: 'Child psychologist', department: 'Clinical', location: 'Kochi', status: 'open', short_description: 'Work with children' },
  { id: 'j2', slug: 'ops', title: 'Operations lead', department: 'Operations', location: '', is_remote: true, status: 'Draft' },
  { id: 'j3', slug: 'old', title: 'Old role', status: 'closed' },
];

beforeEach(() => mockFetch.mockReset());

describe('filterCareers', () => {
  it('filters by status, any case', () => {
    expect(filterCareers(JOBS, { status: ['draft'] }).map((j) => j.id)).toEqual(['j2']);
    expect(filterCareers(JOBS, { status: 'open,closed' }).map((j) => j.id)).toEqual(['j1', 'j3']);
    expect(filterCareers(JOBS, {})).toHaveLength(3);
  });

  it('searches title, department, location and summary', () => {
    expect(filterCareers(JOBS, { q: 'kochi' }).map((j) => j.id)).toEqual(['j1']);
    expect(filterCareers(JOBS, { q: 'OPERATIONS' }).map((j) => j.id)).toEqual(['j2']);
    expect(filterCareers(JOBS, { q: 'children' }).map((j) => j.id)).toEqual(['j1']);
    expect(filterCareers(undefined, { q: 'x' })).toEqual([]);
  });
});

describe('career helpers', () => {
  it('builds paths under the dashboard base', () => {
    expect(careerPublicPath(JOBS[0])).toBe('/career/child-psychologist');
    expect(careerPublicPath({})).toBeNull();
    expect(careerEditPath('/hr', JOBS[1])).toBe('/hr/careers/j2/edit');
    expect(careerNewPath('/admin')).toBe('/admin/careers/new');
  });

  it('finds, confirms and labels', () => {
    expect(findCareer(JOBS, 'j3')?.title).toBe('Old role');
    expect(findCareer(JOBS, undefined)).toBeNull();
    expect(careerConfirmText(JOBS[0])).toBe('Child psychologist');
    expect(careerConfirmText({ slug: 's' })).toBe('s');
    expect(statusOf('OPEN')).toMatchObject({ value: 'open', label: 'Open' });
    expect(statusOf('paused')).toMatchObject({ label: 'paused', color: 'neutral' });
  });

  it('describes the kind of job', () => {
    expect(careerKind(JOBS[0])).toBe('Clinical · Kochi');
    expect(careerKind({ ...JOBS[1], employment_type: 'Full-time' })).toBe('Operations · Remote · Full-time');
    expect(careerKind(null)).toBe('');
  });

  it('words the experience range', () => {
    expect(experienceText({ min_experience_years: 2, max_experience_years: 5 })).toBe('2–5 years');
    expect(experienceText({ min_experience_years: '3', max_experience_years: '3' })).toBe('3 years');
    expect(experienceText({ min_experience_years: 3 })).toBe('3+ years');
    expect(experienceText({ max_experience_years: 2, min_experience_years: '' })).toBe('Up to 2 years');
    expect(experienceText({ min_experience_years: 0 })).toBe('0+ years');
    expect(experienceText({})).toBe('');
  });
});

describe('fetchCareers / careersApi', () => {
  it('asks for every status in one request', async () => {
    mockFetch.mockResolvedValue({ careers: JOBS });
    await expect(fetchCareers()).resolves.toEqual({ careers: JOBS });
    expect(mockFetch).toHaveBeenCalledWith('/careers/admin', { query: { status: 'all', limit: CAREERS_LIMIT } });
    mockFetch.mockResolvedValue(null);
    await expect(fetchCareers()).resolves.toEqual({ careers: [] });
  });

  it('deletes by id', async () => {
    mockFetch.mockResolvedValue({});
    await careersApi.remove('j1');
    expect(mockFetch).toHaveBeenCalledWith('/careers/admin/j1', { method: 'DELETE' });
  });
});
