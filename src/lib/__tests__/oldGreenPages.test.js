/**
 * Story 9.1, req 5: OLD_GREEN_PAGES (e2e/support/oldGreenPages.mjs), the staff
 * pages the smoke e2e lets draw an old green for now, may only shrink. Each entry
 * names a smoke page, the part that still draws the old green and the story that
 * removes it (16.2 or 16.3). The kit pages are never on it.
 */
import { OLD_GREEN_PAGES, OLD_GREEN_PAGES_MAX, OLD_GREENS, oldGreenEntry } from '../../../e2e/support/oldGreenPages.mjs';
import {
  ADMIN_PAGES, DASHBOARD_PAGES, FINANCE_PAGES, PSYCHOLOGIST_PAGES, FINANCE_ROLE_PAGES, PSYCHOLOGIST_ROLE_PAGES,
} from '../../../e2e/support/smokePages.mjs';

const SMOKE = [...ADMIN_PAGES, ...FINANCE_PAGES, ...PSYCHOLOGIST_PAGES, ...DASHBOARD_PAGES, ...FINANCE_ROLE_PAGES, ...PSYCHOLOGIST_ROLE_PAGES];
const key = (e) => `${e.path} (${e.role || 'admin'})`;

describe('OLD_GREEN_PAGES', () => {
  it('only shrinks: never longer than OLD_GREEN_PAGES_MAX', () => {
    expect(OLD_GREEN_PAGES.length).toBeLessThanOrEqual(OLD_GREEN_PAGES_MAX);
  });

  it('OLD_GREEN_PAGES_MAX follows the list down (lower it when an entry goes)', () => {
    expect(OLD_GREEN_PAGES_MAX).toBe(OLD_GREEN_PAGES.length);
  });

  it('each entry is a smoke page, names its part and its story (16.2 or 16.3), once', () => {
    const smokeKeys = new Set(SMOKE.map(key));
    for (const e of OLD_GREEN_PAGES) {
      expect(smokeKeys.has(key(e)) ? key(e) : `${key(e)} is not a smoke page`).toBe(key(e));
      expect(typeof e.part).toBe('string');
      expect(e.part.length).toBeGreaterThan(5);
      expect(['16.2', '16.3']).toContain(e.story);
    }
    expect(new Set(OLD_GREEN_PAGES.map(key)).size).toBe(OLD_GREEN_PAGES.length);
  });

  it('the kit pages are walked and never listed', () => {
    for (const path of ['/admin/kit', '/admin/kit/table']) {
      expect(SMOKE.some((e) => e.path === path)).toBe(true);
      expect(oldGreenEntry({ path })).toBeUndefined();
    }
  });

  it('the probe looks for the three old greens', () => {
    expect(OLD_GREENS).toEqual({ '#025545': [2, 85, 69], '#189E4F': [24, 158, 79], '#012F23': [1, 47, 35] });
  });
});
