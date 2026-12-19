import { agoText, profileReviews, reviewTags } from '../profileData';

// D11.9: the details answer's reviews (real first, then koott-b's demo ones) as Figma's cards.

const details = {
  reviews: [
    { id: 's1', rating: 4, words: 'Real words.', tags: ['Felt heard'], at: '2026-12-01', by: 'Anu K.' },
    { id: 'demo-1', rating: 5, words: '“Calm and kind.”', tags: ['Felt heard', 'Patient'], at: '2026-12-05', by: 'Meera S.', concern: 'Anxiety', sessions: 6, demo: true },
    { id: 'demo-2', rating: 9, words: '  ', tags: [], by: 'Riya T.' },
    { id: 'demo-3', words: 'One session.', tags: ['Patient', 'Patient', 'In Malayalam'], by: 'Rahul T.', concern: 'Grief', sessions: 1, demo: true },
  ],
};

describe('profileReviews', () => {
  it('keeps the order, drops reviews without words, writes the meta line', () => {
    const got = profileReviews(details);
    expect(got.map((r) => r.id)).toEqual(['s1', 'demo-1', 'demo-3']);
    expect(got[0]).toEqual({ id: 's1', quote: 'Real words.', name: 'Anu K.', meta: '', rating: 4, at: '2026-12-01', tags: ['Felt heard'] });
    expect(got[1]).toMatchObject({ quote: 'Calm and kind.', name: 'Meera S.', meta: 'Anxiety · 6 sessions', rating: 5 });
    expect(got[2].meta).toBe('Grief · 1 session');
    expect(got[2].rating).toBe(5);
  });

  it('is empty without reviews, so the section is not drawn', () => {
    expect(profileReviews({})).toEqual([]);
    expect(profileReviews({ reviews: 'x' })).toEqual([]);
    expect(profileReviews(null)).toEqual([]);
  });
});

describe('reviewTags', () => {
  it('counts each tag once per review, most used first, at most 3', () => {
    const got = reviewTags(profileReviews(details));
    expect(got).toEqual([{ label: 'Felt heard', count: 2 }, { label: 'Patient', count: 2 }, { label: 'In Malayalam', count: 1 }]);
    expect(reviewTags(profileReviews(details), 1)).toEqual([{ label: 'Felt heard', count: 2 }]);
    expect(reviewTags([])).toEqual([]);
  });
});

describe('agoText', () => {
  const now = Date.parse('2026-12-19');
  it('writes Figma\'s "2 weeks ago"', () => {
    expect(agoText('2026-12-19', now)).toBe('Today');
    expect(agoText('2026-12-18', now)).toBe('1 day ago');
    expect(agoText('2026-12-05', now)).toBe('2 weeks ago');
    expect(agoText('2026-10-10', now)).toBe('2 months ago');
    expect(agoText('2025-11-01', now)).toBe('1 year ago');
  });
  it('is empty without a date, before hydration, or for a future date', () => {
    expect(agoText(null, now)).toBe('');
    expect(agoText('2026-12-01', NaN)).toBe('');
    expect(agoText('2027-01-01', now)).toBe('');
  });
});
