import { RELATIONSHIPS, bookingForBody, someoneProblem } from '../constants';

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
