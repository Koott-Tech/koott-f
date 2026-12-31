import { RELATIONSHIPS, bookingForBody, planFitsKind, singlePriceFor, someoneProblem } from '../constants';

describe('booking for someone else (B4, 3.14 shape)', () => {
  const ok = { name: '  Ravi Menon ', relationship: 'Parent', age: '64' };

  it('takes what koott-b takes', () => {
    expect(someoneProblem(ok)).toBe('');
    expect(someoneProblem({ ...ok, age: '0' })).toBe('');
    expect(someoneProblem({ ...ok, age: '120' })).toBe('');
    expect(someoneProblem({ ...ok, name: 'ര'.repeat(80) })).toBe('');
  });

  it('names what is missing', () => {
    expect(someoneProblem({ ...ok, name: '  ' })).toBe('Please enter their name.');
    expect(someoneProblem({ ...ok, name: 'a'.repeat(81) })).toBe('Please enter their name.');
    expect(someoneProblem({ ...ok, relationship: '' })).toBe('Please choose how they are related to you.');
    expect(someoneProblem({ ...ok, age: '' })).toBe('Please enter their age (0 to 120).');
    expect(someoneProblem({ ...ok, age: '121' })).toBe('Please enter their age (0 to 120).');
    expect(someoneProblem({ ...ok, age: '6.5' })).toBe('Please enter their age (0 to 120).');
  });

  it('sends { name, relationship, age } only for someone else', () => {
    expect(bookingForBody('myself', ok)).toBeUndefined();
    expect(bookingForBody('someone', ok)).toEqual({ name: 'Ravi Menon', relationship: 'Parent', age: 64 });
  });

  it('offers relationships koott-b accepts (1–40 characters)', () => {
    RELATIONSHIPS.forEach((r) => expect(r.length).toBeGreaterThan(0));
    RELATIONSHIPS.forEach((r) => expect(r.length).toBeLessThanOrEqual(40));
  });
});

describe('the plans of a kind, and what one of their sessions costs alone', () => {
  const plan = (package_type, session_count, price) => ({ package_type, session_count, price });
  const rows = [plan('individual', 1, 1299), plan('cs_init_child', 1, 3000), plan('couple', 1, 1800), plan('psychiatry_15', 1, 700), plan('psychiatry_30', 1, 1200)];

  it('both consultation lengths are offered under Psychiatry, a couple plan only under Couple', () => {
    expect(planFitsKind(rows[4], 'psychiatry_15')).toBe(true);
    expect(planFitsKind(rows[2], 'individual')).toBe(false);
  });

  it('a pack is compared with the single of its own kind', () => {
    const t = { price: 999 };
    expect(singlePriceFor(plan('package_3', 3, 3499), rows, t)).toBe(1299);
    expect(singlePriceFor(plan('couple_package_3', 3, 4800), rows, t)).toBe(1800);
    expect(singlePriceFor(plan('couple_package_3', 3, 4800), [], t)).toBe(0);
    expect(singlePriceFor(plan('package_3', 3, 3499), [], t)).toBe(999);
  });
});
