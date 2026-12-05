import { demoMediaFor, orderedForDemo, slugHash } from '../demoProfileMedia';

describe('demoProfileMedia', () => {
  it('orders by display_order, then name', () => {
    const list = [
      { id: 'c', first_name: 'Zara', display_order: 2 },
      { id: 'a', first_name: 'Anu', display_order: null },
      { id: 'b', first_name: 'Bina', display_order: 2 },
      { id: 'd', first_name: 'Dev', display_order: 1 },
    ];
    expect(orderedForDemo(list).map((t) => t.id)).toEqual(['d', 'b', 'c', 'a']);
  });

  it('gives the first profile everything and the second nothing', () => {
    const one = demoMediaFor({ slug: 'x', index: 0, enabled: true });
    expect(one.clips.length).toBeGreaterThan(0);
    expect(new Set(one.media.map((m) => m.type))).toEqual(new Set(['article', 'video', 'podcast']));
    expect(demoMediaFor({ slug: 'y', index: 1, enabled: true })).toEqual({ clips: [], media: [] });
  });

  it('seeds the mix from the slug, so it is stable', () => {
    const a = demoMediaFor({ slug: 'irene-cherian', index: 4, enabled: true });
    expect(demoMediaFor({ slug: 'irene-cherian', index: 7, enabled: true })).toEqual(a);
    expect(slugHash('a')).not.toBe(slugHash('b'));
    // across many slugs, the mix is not all-or-nothing
    const sizes = Array.from({ length: 40 }, (_, i) => demoMediaFor({ slug: `t-${i}`, index: 2, enabled: true }).media.length);
    expect(new Set(sizes).size).toBeGreaterThan(2);
  });

  it('is off when disabled', () => {
    expect(demoMediaFor({ slug: 'x', index: 0, enabled: false })).toEqual({ clips: [], media: [] });
  });
});

describe('demoProfileMedia mix', () => {
  it('never leaves a profile from index 2 on with no media', () => {
    for (let i = 0; i < 200; i += 1) {
      expect(demoMediaFor({ slug: `s-${i}`, index: 2, enabled: true }).media.length).toBeGreaterThan(0);
    }
  });
});
