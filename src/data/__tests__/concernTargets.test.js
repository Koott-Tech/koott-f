/**
 * Story 7.2 requirements 1 and 5: D6's concern map (data/concernTargets) and
 * the Concerns hub's rows (data/concernsHub). Each concern and each row has
 * exactly one target; a condition target is a real condition page; a row that
 * shares a slug with a concern goes where the concern goes; no row goes to
 * /conditions/<slug> (W2).
 */
import { CONDITION_SLUGS } from '@/data/conditions';
import { CONDITION_MENU } from '@/data/conditions/menu';
import { CONCERN_SLUGS } from '@/data/concernDetails';
import { CONCERN_CONDITION, CONCERN_TARGETS, LISTING, concernTarget, listingForConcern } from '@/data/concernTargets';
import {
  HUB_FEATURED, HUB_GROUPS, allConditionsGroup, filterGroups, hubGroups, sharedConcernRows,
} from '@/data/concernsHub';
import { LISTING_PATH } from '@/lib/filters/listingUrl';

const LISTING_TARGET = /^\/book-malayali-psychologists\?concern=[a-z0-9-]+$/;
const isConditionTarget = (href) => CONDITION_SLUGS.includes(String(href).replace(/^\//, ''));

describe('D6 concern map (concernTargets)', () => {
  test('covers the 33 concerns exactly, no more', () => {
    expect(CONCERN_SLUGS).toHaveLength(33);
    expect(Object.keys(CONCERN_CONDITION).sort()).toEqual([...CONCERN_SLUGS].sort());
    expect(Object.keys(CONCERN_TARGETS).sort()).toEqual([...CONCERN_SLUGS].sort());
  });

  test('each concern has one target: a real condition page, or the listing with that concern', () => {
    for (const slug of CONCERN_SLUGS) {
      const target = CONCERN_TARGETS[slug];
      expect(typeof target).toBe('string');
      if (CONCERN_CONDITION[slug]) {
        expect(CONDITION_SLUGS).toContain(CONCERN_CONDITION[slug]);
        expect(target).toBe(`/${CONCERN_CONDITION[slug]}`);
      } else {
        expect(target).toBe(`/book-malayali-psychologists?concern=${slug}`);
      }
      expect(target.startsWith('/conditions/')).toBe(false);
    }
  });

  test('concernTarget reads the map; an unknown slug has none', () => {
    expect(concernTarget('anxiety')).toBe('/anxiety-treatment');
    expect(concernTarget(' OCD ')).toBe('/ocd-treatment');
    expect(concernTarget('loneliness')).toBe(listingForConcern('loneliness'));
    expect(concernTarget('no-such-concern')).toBeNull();
    expect(concernTarget('')).toBeNull();
  });

  test('its listing path is the listing\'s', () => {
    expect(LISTING).toBe(LISTING_PATH);
  });
});

describe('Concerns hub rows (concernsHub)', () => {
  const rows = hubGroups().flatMap((g) => g.rows);

  test('Figma\'s five groups and their rows, in order', () => {
    expect(HUB_GROUPS.map((g) => g.title)).toEqual(['Feelings', 'Relationships', 'Life events', 'Conditions', 'Children and teens']);
    expect(HUB_GROUPS.map((g) => g.rows.length)).toEqual([4, 3, 3, 5, 2]);
  });

  test('every row has exactly one target: a real condition page or the listing with a concern', () => {
    for (const r of rows) {
      expect(typeof r.href).toBe('string');
      expect(isConditionTarget(r.href) || LISTING_TARGET.test(r.href)).toBe(true);
      expect(r.href.startsWith('/conditions/')).toBe(false);
    }
    for (const f of HUB_FEATURED) expect(isConditionTarget(f.href)).toBe(true);
  });

  test('a row slug appears once per group', () => {
    for (const g of hubGroups()) {
      const slugs = g.rows.map((r) => r.slug);
      expect(new Set(slugs).size).toBe(slugs.length);
    }
  });

  test('rows that share a slug with a concern go where D6 sends the concern', () => {
    const shared = sharedConcernRows();
    expect(shared.length).toBeGreaterThan(10);
    for (const r of shared) expect([r.slug, r.href]).toEqual([r.slug, CONCERN_TARGETS[r.slug]]);
    for (const f of HUB_FEATURED.filter((c) => c.slug in CONCERN_TARGETS)) {
      expect([f.slug, f.href]).toEqual([f.slug, CONCERN_TARGETS[f.slug]]);
    }
  });

  test('Q28: the closing group links every condition page in the menu, once each', () => {
    const all = allConditionsGroup();
    const menuSlugs = CONDITION_MENU.flatMap((c) => [...c.items, ...c.groups.flatMap((g) => g.items)]).map((i) => i.slug);
    expect(all.title).toBe('All conditions');
    expect(all.rows.map((r) => r.href)).toEqual(menuSlugs.map((s) => `/${s}`));
    expect([...menuSlugs].sort()).toEqual([...CONDITION_SLUGS].sort());
    expect(all.rows.find((r) => r.slug === 'sleep-disorder-treatment').label).toBe('Sleep Disorder');
    for (const r of all.rows) expect(['ring', 'half', 'star', 'circle', 'pill']).toContain(r.shape);
  });

  test('the search keeps rows whose label holds the words, and drops empty groups', () => {
    const groups = hubGroups();
    expect(filterGroups(groups, '')).toBe(groups);
    const sleep = filterGroups(groups, '  SLEEP ');
    expect(sleep.flatMap((g) => g.rows).map((r) => r.href)).toEqual(['/sleep-disorder-treatment']);
    const stress = filterGroups(groups, 'stress').flatMap((g) => g.rows.map((r) => r.label));
    expect(stress).toEqual(['Anxiety and stress', 'Burnout and work stress']);
    expect(filterGroups(groups, 'zzz')).toEqual([]);
  });
});
