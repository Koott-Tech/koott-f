const fs = require('fs');
const path = require('path');
import { CONCERNS, CONCERN_SLUGS, concernFor, concernSlugFor, findConcern } from '../concernDetails';

/* Every area_of_expertise value the seeds use must reach a page. */
const SEED_DEMO = ['anxiety', 'depression', 'stress', 'relationships', 'sleep', 'trauma', 'grief', 'adhd',
  'bipolar-disorder', 'ocd', 'child-behaviour', 'parenting', 'school-stress', 'intimacy', 'communication'];
const THERAPISTS_JSON = path.join(__dirname, '../../../../koott-b/data/koott-therapists.json');

function valuesInBackendSeed() {
  if (!fs.existsSync(THERAPISTS_JSON)) return [];
  const raw = JSON.parse(fs.readFileSync(THERAPISTS_JSON, 'utf8'));
  const list = Array.isArray(raw) ? raw : Object.values(raw)[0];
  return list.flatMap((t) => (Array.isArray(t.area_of_expertise) ? t.area_of_expertise : []));
}

describe('concernDetails', () => {
  it('has unique slugs and full copy for every concern', () => {
    expect(new Set(CONCERN_SLUGS).size).toBe(CONCERNS.length);
    CONCERNS.forEach((c) => {
      expect(c.title).toBeTruthy();
      expect(c.what.length).toBeGreaterThan(40);
      expect(c.signs.length).toBeGreaterThanOrEqual(3);
      expect(c.helps.length).toBeGreaterThanOrEqual(3);
    });
  });

  it('maps every expertise value in use to a page', () => {
    [...SEED_DEMO, ...valuesInBackendSeed()].forEach((v) => {
      expect(findConcern(concernSlugFor(v))).not.toBeNull();
    });
  });

  it('judges by the leading term', () => {
    expect(concernSlugFor('Anxiety, Depression and Grief')).toBe('anxiety');
    expect(concernSlugFor('Depressive Disorders & Bipolar Disorder')).toBe('depression');
    expect(concernSlugFor('OCD (Obsessive-Compulsive Disorder)')).toBe('ocd');
    expect(concernSlugFor('bipolar-disorder')).toBe('bipolar');
    expect(concernSlugFor('Fear of mistakes, perfectionism')).toBe('overthinking');
    expect(concernFor('something nobody wrote').slug).toBe('talking-therapy');
  });
});
