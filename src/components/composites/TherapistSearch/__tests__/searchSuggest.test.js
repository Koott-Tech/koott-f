import {
  COMMON_CONCERNS, RECENT_MAX, appliesCrisis, chipConcerns, isCrisisConcern, concernsOf, expertsForConcern, expertsOf, highlight, isCrisis,
  matchConcerns, matchTherapists, readRecent, suggest, textHit, withRecent, withinOneEdit, writeRecent,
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

test("Figma's common concerns that find a concern we list, in Figma's order", () => {
  expect(chipConcerns(COMMON_CONCERNS, concerns).map((c) => [c.word, c.concern.value])).toEqual([
    ['Anxiety', 'anxiety-disorders'], ['Stress', 'stress-management'], ['Depression', 'depressive-disorders'],
    ['Loneliness', 'loneliness'], ['Relationships', 'relationship-skills'], ['Sleep', 'sleep-disorders'],
    ['Trauma', 'trauma'], ['Addictions', 'addiction'],
  ]);
});

test("the eight role pages, Figma's shapes, and each one's listing pick", () => {
  expect(experts.map((e) => e.label)).toEqual([
    'Consultant Psychologist', 'Clinical Psychologist', 'Couple Therapist', 'Psychiatrist',
    'Sex & Intimacy Specialist', 'Child Psychologist', 'Parenting Specialist', 'Geriatric Specialist',
  ]);
  expect(experts[0].pick).toEqual({ applied: { qualification: ['role-consultant-psychologist'] }, query: '' });
  expect(experts[4].pick).toEqual({ applied: {}, query: 'sexual' });
  expect(experts[4].shape).toBe('pill-amber');
});

test('experts for a concern are the roles of the therapists who help with it', () => {
  expect(expertsForConcern('anxiety-disorders', experts, cards).map((e) => e.slug))
    .toEqual(['consultant-psychologist', 'psychiatrists']);
});

test('therapists by name, a leading "Dr." not needed', () => {
  expect(matchTherapists('thani', cards).map((c) => c.id)).toEqual([1]);
  expect(matchTherapists('meera', cards).map((c) => c.id)).toEqual([3]);
  expect(matchTherapists('', cards)).toEqual([]);
});

test('crisis words come first, with two experts below', () => {
  expect(isCrisis('self harm')).toBe(true);
  expect(isCrisis('I want to die')).toBe(true);
  expect(isCrisis('anxiety')).toBe(false);
  expect(suggest('suicidal thoughts', { concerns, experts, cards })).toEqual({
    mode: 'crisis', experts: [experts[0], experts[3]],
  });
});

test('Suicide & self-harm prevention keeps the helpline: crisis words still answer crisis, and results that offer it say so', () => {
  const withCrisis = concernsOf(
    [{ id: 'expertise', label: 'Concerns', options: [...panes[0].options, { value: 'suicide-self-harm', label: 'Suicide & self-harm prevention' }] }],
    { expertise: [...vocab.expertise, { value: 'suicide-self-harm', label: 'Suicide & self-harm prevention', conditions: ['suicide-self-harm', 'crisis'] }] },
  );
  // Typed crisis words: the helpline first, as before (the concern never replaces it).
  expect(suggest('suicide', { concerns: withCrisis, experts, cards }).mode).toBe('crisis');
  expect(suggest('self-harm', { concerns: withCrisis, experts, cards }).mode).toBe('crisis');
  // Words that find the concern without being crisis words: results, with the helpline on top.
  const prevention = suggest('prevention', { concerns: withCrisis, experts, cards });
  expect(prevention.mode).toBe('results');
  expect(prevention.concerns.map((c) => c.value)).toEqual(['suicide-self-harm']);
  expect(prevention.crisis).toBe(true);
  expect(suggest('crisis', { concerns: withCrisis, experts, cards }).crisis).toBe(true);
  expect(suggest('anx', { concerns: withCrisis, experts, cards }).crisis).toBe(false);
  // Applied as a filter (the listing): the helpline shows.
  expect(isCrisisConcern('suicide-self-harm')).toBe(true);
  expect(isCrisisConcern('anxiety-disorders')).toBe(false);
  expect(appliesCrisis({ expertise: ['anxiety-disorders', 'suicide-self-harm'] })).toBe(true);
  expect(appliesCrisis({ expertise: ['anxiety-disorders'] })).toBe(false);
  expect(appliesCrisis(null)).toBe(false);
});

test('one answer per query: idle, results, no match', () => {
  expect(suggest('  ', { concerns, experts, cards })).toEqual({ mode: 'idle' });
  const anx = suggest('anx', { concerns, experts, cards });
  expect(anx.mode).toBe('results');
  expect(anx.concernFor.value).toBe('anxiety-disorders');
  expect(anx.expertsFor.map((e) => e.slug)).toEqual(['consultant-psychologist', 'psychiatrists']);
  const psych = suggest('psychiatrist', { concerns, experts, cards });
  expect(psych.experts.map((e) => e.slug)).toEqual(['psychiatrists']);
  expect(psych.therapists).toEqual([]);
  expect(suggest('astrology', { concerns, experts, cards })).toEqual({ mode: 'none' });
});

test('recent picks: newest first, no repeats, at most six, kept in this browser', () => {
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
