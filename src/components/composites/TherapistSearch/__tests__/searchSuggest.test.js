import {
  RECENT_MAX, appliesCrisis, isCrisisConcern, concernsOf, expertsOf, highlight, isCrisis, matchConcerns,
  matchTherapists, readRecent, textHit, withRecent, withinOneEdit, writeRecent,
} from '../searchSuggest';

const vocab = {
  expertise: [
    { value: 'anxiety-disorders', label: 'Anxiety disorders', conditions: ['anxiety'] },
    { value: 'depressive-disorders', label: 'Depressive disorders', conditions: ['depression'] },
    { value: 'relationship-skills', label: 'Relationship skills', conditions: ['relationships'] },
    { value: 'stress-management', label: 'Stress management', conditions: ['stress-burnout'] },
    { value: 'addiction', label: 'Addiction', conditions: ['addiction'] },
    { value: 'loneliness', label: 'Loneliness', conditions: ['loneliness'] },
    { value: 'sleep-disorders', label: 'Sleep disorders', conditions: ['sleep'] },
    { value: 'trauma', label: 'Trauma', conditions: ['trauma'] },
  ],
};
const panes = [{ id: 'expertise', label: 'Concerns', options: vocab.expertise.map(({ value, label }) => ({ value, label })) }];
const concerns = concernsOf(panes, vocab);
const experts = expertsOf();
const card = (id, name, extra = {}) => ({
  id, name, role: 'Consultant Psychologist', photo: null, rawTags: [], expertise: [], specialist: null,
  qualifications: { roles: [], degrees: [] }, ...extra,
});
const cards = [
  card(1, 'Dr. Thaniya K Leela', { expertise: ['anxiety-disorders'], qualifications: { roles: ['Consultant Psychologist'], degrees: [] } }),
  card(2, 'Dr. Arun Nair', { role: 'Psychiatrist', expertise: ['anxiety-disorders'], qualifications: { roles: ['Psychiatrist'], degrees: [] } }),
  card(3, 'Meera Das', { expertise: ['trauma'], qualifications: { roles: ['Clinical Psychologist'], degrees: [] } }),
];

test('one edit apart: a change, an insert, a delete or a swap of neighbours', () => {
  expect(withinOneEdit('anxeity', 'anxiety')).toBe(true);
  expect(withinOneEdit('slep', 'sleep')).toBe(true);
  expect(withinOneEdit('sleeep', 'sleep')).toBe(true);
  expect(withinOneEdit('trauma', 'drama')).toBe(false);
});

test('a query meets a name word by word, by its start, its plural or a small typo', () => {
  expect(textHit('anx', 'Anxiety disorders')).toBe('prefix');
  expect(textHit('relationships', 'Relationship skills')).toBe('prefix');
  expect(textHit('anxeity', 'Anxiety disorders')).toBe('fuzzy');
  expect(textHit('ast', 'Anxiety disorders')).toBe(null);
  expect(textHit('', 'Anxiety')).toBe(null);
});

test('the bold part is where a word starts with the query (frames 02, 05)', () => {
  expect(highlight('Dr. Thaniya K Leela', 'thani')).toEqual([
    { text: 'Dr. ', hit: false }, { text: 'Thani', hit: true }, { text: 'ya K Leela', hit: false },
  ]);
  expect(highlight('Anxiety disorders', 'anx')[0]).toEqual({ text: 'Anx', hit: true });
  expect(highlight('Anxiety', 'xie')).toEqual([{ text: 'Anxiety', hit: false }]);
});

test('concerns are found by name first, then by an everyday word from /tags', () => {
  expect(matchConcerns('anx', concerns).map((c) => [c.value, c.by])).toEqual([['anxiety-disorders', 'name']]);
  expect(matchConcerns('burnout', concerns).map((c) => [c.value, c.by])).toEqual([['stress-management', 'word']]);
  expect(matchConcerns('depression', concerns).map((c) => c.value)).toEqual(['depressive-disorders']);
});

test("the eight role pages, and each one's pick: the therapist type", () => {
  expect(experts.map((e) => e.label)).toEqual([
    'Consultant Psychologist', 'Clinical Psychologist', 'Couple Therapist', 'Psychiatrist',
    'Sex & Intimacy Specialist', 'Child Psychologist', 'Parenting Specialist', 'Geriatric Specialist',
  ]);
  expect(experts[0].pick).toEqual({ applied: { type: ['consultant-psychologist'] }, query: '' });
  expect(experts[4].pick).toEqual({ applied: { type: ['sex-and-intimacy-specialist'] }, query: '' });
});

test('therapists by name, a leading "Dr." not needed', () => {
  expect(matchTherapists('thani', cards).map((c) => c.id)).toEqual([1]);
  expect(matchTherapists('meera', cards).map((c) => c.id)).toEqual([3]);
  expect(matchTherapists('', cards)).toEqual([]);
});

test('crisis words', () => {
  expect(isCrisis('self harm')).toBe(true);
  expect(isCrisis('I want to die')).toBe(true);
  for (const q of ['i can’t go on', "I can't go on", 'i cant go on', 'I cannot go on anymore']) expect([q, isCrisis(q)]).toEqual([q, true]);
  expect(isCrisis('anxiety')).toBe(false);
});

test('a concern that must keep the helpline on screen', () => {
  expect(isCrisisConcern('suicide-self-harm')).toBe(true);
  expect(isCrisisConcern('anxiety-disorders')).toBe(false);
  expect(appliesCrisis({ expertise: ['anxiety-disorders', 'suicide-self-harm'] })).toBe(true);
  expect(appliesCrisis({ expertise: ['anxiety-disorders'] })).toBe(false);
  expect(appliesCrisis(null)).toBe(false);
});

test('recent picks: newest first, no repeats, at most five, kept in this browser', () => {
  let list = [];
  for (let i = 0; i < 8; i += 1) list = withRecent(list, { kind: 'query', id: `q${i}`, label: `q${i}` });
  expect(list).toHaveLength(RECENT_MAX);
  list = withRecent(list, { kind: 'query', id: 'q5', label: 'q5' });
  expect(list[0].id).toBe('q5');
  expect(list.filter((r) => r.id === 'q5')).toHaveLength(1);

  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
  writeRecent(list, storage);
  expect(readRecent(storage)).toEqual(list);
  writeRecent([], storage);
  expect(readRecent(storage)).toEqual([]);
  expect(readRecent({ getItem: () => '{bad' })).toEqual([]);
});
