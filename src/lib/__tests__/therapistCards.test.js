import { bookHref, concernTags, profileHref, titleCase, toCard, toListCard, withConcernTags } from '../therapistCards';

// Story 4.1, requirement 2: one card mapping, shared by the listing, Home and the condition pages.
const P = {
  id: 't1', first_name: 'Meera', last_name: 'Nair', designation: 'Clinical Psychologist', experience_years: 9,
  price: 1500, languages: ['Malayalam', 'English'], cover_image_url: '/a.webp', area_of_expertise: ['anxiety', 'stress-burnout', 'adhd'],
  expertise: ['anxiety-disorders'], therapy_methods: ['cbt'], session_modes: ['online', 'in_person'], description: 'Calm sessions.',
};

describe('toCard (the old card, condition pages)', () => {
  test('keeps the shape BookMalayaliPsychologists gave', () => {
    expect(toCard(P)).toEqual({
      id: 't1', slug: 'meera-nair', pageSlug: 'meera-nair', name: 'Meera Nair', role: 'Clinical Psychologist', years: 9, bookable: true, price: 1500,
      languages: ['Malayalam', 'English'], experience: '9+ years of experience', priceFrom: 'Starting from INR1500', bio: 'Calm sessions.',
      modes: ['audio', 'video'], photo: '/a.webp', specialist: null, concerns: ['anxiety', 'stress-burnout', 'adhd'],
    });
    expect(toCard({ id: 2, first_name: 'A', last_name: 'B' }).languages).toEqual(['Malayalam', 'English']);
  });
});

describe('toListCard (the shared card, Home and the listing)', () => {
  test('Home’s fields, plus what the listing’s panes read', () => {
    const c = toListCard({ ...P, individual_session_price: 1300 });
    expect(c).toMatchObject({
      id: 't1', slug: 'meera-nair', name: 'Meera Nair', role: 'Clinical Psychologist', photo: '/a.webp', voice: null, years: 9,
      price: 1300, tags: ['Anxiety', 'Stress Burnout', 'ADHD'], rawTags: ['anxiety', 'stress-burnout', 'adhd'],
      expertise: ['anxiety-disorders'], methods: ['cbt'], modes: ['online', 'in_person'], childTeen: false,
    });
  });

  test('defaults: online when no modes, the two languages, child work found', () => {
    const c = toListCard({ id: 3, first_name: 'Anjali', last_name: 'Thomas', designation: 'Child Psychologist' });
    expect(c.modes).toEqual(['online']);
    expect(c.languages).toEqual(['Malayalam', 'English']);
    expect(c.childTeen).toBe(true);
    expect(c.price).toBe(0);
  });

  test('titleCase keeps written-out labels', () => {
    expect(titleCase('Anxiety and stress')).toBe('Anxiety and stress');
    expect(titleCase('ocd')).toBe('OCD');
  });

  test('links by slug, else by id', () => {
    expect(bookHref({ slug: 'meera-nair' })).toBe('/book/meera-nair');
    expect(profileHref({ slug: 'meera-nair', pageSlug: 'irene-mariam' })).toBe('/service-page/irene-mariam');
    expect(profileHref({ id: 'x y' })).toBe('/therapist-profile?doctor=x%20y');
  });

  test('story 4.2: a stored profile slug with no name slug links the profile straight, not the old page', () => {
    expect(profileHref({ id: 'a1', slug: '', pageSlug: 'meera-nair-psychologist' })).toBe('/service-page/meera-nair-psychologist');
    expect(bookHref({ id: 'a1', slug: '' })).toBe('/therapist-profile?doctor=a1');
  });
});

describe('concern tags and card tags (D11.5)', () => {
  const OPTIONS = [
    { value: 'anxiety-disorders', label: 'Anxiety' },
    { value: 'trauma', label: 'Trauma' },
    { value: 'ocd', label: 'OCD' },
  ];
  test('toListCard keeps concerns in order and at most three card tags', () => {
    const c = toListCard({ id: 1, name: 'A', concerns: ['trauma', 'ocd'], card_tags: ['One', ' Two ', '', 'Three', 'Four'] });
    expect(c.concerns).toEqual(['trauma', 'ocd']);
    expect(c.cardTags).toEqual(['One', 'Two', 'Three']);
    expect(toListCard({ id: 2, name: 'B' })).toMatchObject({ concerns: [], cardTags: [] });
  });
  test('the marquee reads the Concerns labels in the therapist\'s order', () => {
    expect(concernTags({ concerns: ['ocd', 'anxiety-disorders', 'grief-and-loss'], tags: ['Old'] }, OPTIONS))
      .toEqual(['OCD', 'Anxiety', 'Grief And Loss']);
  });
  test('no concerns: the old tags stay', () => {
    expect(concernTags({ concerns: [], tags: ['Old'] }, OPTIONS)).toEqual(['Old']);
    const cards = [{ id: 1, concerns: [], tags: ['Old'] }, { id: 2, concerns: ['trauma'], tags: ['X'] }];
    const panes = [{ id: 'expertise', options: OPTIONS }];
    expect(withConcernTags(cards, panes).map((c) => c.tags)).toEqual([['Old'], ['Trauma']]);
  });
});

test('a therapist who takes no bookings: no price on the card (story 2.4)', () => {
  expect(toCard({ ...P, bookable: false })).toMatchObject({ bookable: false, price: 0 });
  expect(toListCard({ ...P, bookable: false }).price).toBe(0);
  expect(toListCard({ ...P, bookable: true })).toMatchObject({ bookable: true, price: 1500 });
});
