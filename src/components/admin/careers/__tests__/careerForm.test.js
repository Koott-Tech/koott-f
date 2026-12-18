import fixture from '../../../../../e2e/support/fixtures/editors/careers.json';
import {
  EMPTY_CAREER,
  addPoint,
  careerFormValues,
  careerPayload,
  changePoint,
  pointsOf,
} from '../careerForm';

const FIELDS = Object.keys(EMPTY_CAREER);

describe('careerFormValues', () => {
  it('holds every form field of a loaded job, and nothing else', () => {
    const v = careerFormValues(fixture.record);
    expect(Object.keys(v)).toEqual(FIELDS);
    for (const k of FIELDS) expect(v[k]).toEqual(fixture.record[k]);
  });

  it('fills gaps as the old edit page did', () => {
    expect(careerFormValues({ title: 'X', min_experience_years: 0, max_experience_years: null })).toEqual({
      ...EMPTY_CAREER,
      title: 'X',
      min_experience_years: 0,
      max_experience_years: '',
    });
  });
});

describe('careerPayload', () => {
  it('an unchanged edit sends back what it loaded', () => {
    const body = careerPayload(careerFormValues(fixture.record), { isNew: false });
    expect(body).toEqual(Object.fromEntries(FIELDS.map((k) => [k, fixture.record[k]])));
  });

  it('an edit sends an empty experience as null and a typed one as a number', () => {
    const body = careerPayload({ ...EMPTY_CAREER, min_experience_years: '', max_experience_years: '4' }, { isNew: false });
    expect(body.min_experience_years).toBeNull();
    expect(body.max_experience_years).toBe(4);
  });

  it('a new job sends an empty experience as \'\' and a filled one as a number', () => {
    const body = careerPayload({ ...EMPTY_CAREER, max_experience_years: '6' }, { isNew: true });
    expect(body.min_experience_years).toBe('');
    expect(body.max_experience_years).toBe(6);
    expect(body).not.toBe(EMPTY_CAREER);
  });
});

describe('point lists', () => {
  it('always shows at least one box', () => {
    expect(pointsOf('')).toEqual(['']);
    expect(pointsOf('a\nb')).toEqual(['a', 'b']);
  });

  it('adds an empty point at the end', () => {
    expect(addPoint('')).toBe('\n');
    expect(addPoint('a')).toBe('a\n');
  });

  it('drops emptied points except the last one', () => {
    expect(changePoint('a\nb\nc', 1, '')).toBe('a\nc');
    expect(changePoint('a\n', 1, '')).toBe('a\n');
    expect(changePoint('a\n', 1, 'b')).toBe('a\nb');
  });
});
