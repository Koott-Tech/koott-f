// Story 13.2: the axe regression check (e2e/journeys/support/axe-check.mjs) fails
// only when a non-excepted critical or serious count rises above the baseline.
import { compareAxe } from '../../../e2e/journeys/support/axe-check.mjs';

const baseline = { criticalNotExcepted: 16, seriousNotExcepted: 81 };

describe('compareAxe', () => {
  it('passes at the baseline', () => {
    const r = compareAxe({ criticalNotExcepted: 16, seriousNotExcepted: 81 }, baseline);
    expect(r.ok).toBe(true);
    expect(r.rows.map((x) => x.change)).toEqual(['same', 'same']);
  });

  it('fails when either count rises', () => {
    expect(compareAxe({ criticalNotExcepted: 17, seriousNotExcepted: 81 }, baseline).ok).toBe(false);
    expect(compareAxe({ criticalNotExcepted: 16, seriousNotExcepted: 82 }, baseline).ok).toBe(false);
  });

  it('passes and flags a fall below the baseline', () => {
    const r = compareAxe({ criticalNotExcepted: 10, seriousNotExcepted: 81 }, baseline);
    expect(r.ok).toBe(true);
    expect(r.rows[0]).toEqual({ name: 'critical', now: 10, baseline: 16, change: 'down' });
  });

  it('refuses a report or baseline without the counts', () => {
    expect(() => compareAxe({}, baseline)).toThrow(/missing/);
  });
});
