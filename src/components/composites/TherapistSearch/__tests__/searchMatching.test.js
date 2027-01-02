import { withConditions } from '@/lib/filters/therapistFilters';
import { buildFilterPanes } from '@/components/composites/TherapistFilters/filterConfig';
import { ask, exactPick, ideaRows, lookingFor, nothingPicks, sourcesOf, withoutPart } from '../searchMatching';
import { TOPICS, TRY_ROWS } from '../searchWords';
import { readEntry } from '../recentSearches';

const row = (value, label, conditions = []) => ({ value, label, conditions, isActive: true });
const vocab = {
  condition: [row('anxiety', 'Anxiety'), row('social-anxiety', 'Social anxiety'), row('depression', 'Depression'), row('sleep', 'Sleep'), row('addiction', 'Addiction')],
  expertise: [
    row('anxiety-disorders', 'Anxiety disorders', ['anxiety']), row('stress-management', 'Stress management', ['stress']),
    row('anger-management', 'Anger management', ['anger']), row('relationship-skills', 'Relationship skills', ['relationships']),
    row('work-related-concerns', 'Work related concerns', ['burnout']), row('overthinking', 'Overthinking'),
    row('suicide-self-harm', 'Suicide & self-harm prevention', ['suicide-self-harm']), row('phobias', 'Phobias'),
  ],
  method: [],
};
const person = (id, name, over = {}) => ({
  id, name, role: 'Consultant Psychologist', photo: `/p/${id}.jpg`, rawTags: [], expertise: [], methods: [], modes: ['online'], languages: ['Malayalam', 'English'],
  price: 1200, specialist: null, childTeen: false, qualifications: { roles: ['Consultant Psychologist'], degrees: [] }, ...over,
});
const people = withConditions([
  person('1', 'Dr. Thaniya K Leela', { rawTags: ['anxiety', 'social-anxiety', 'sleep'], expertise: ['stress-management', 'anger-management', 'overthinking'], languages: ['Malayalam', 'Tamil'] }),
  person('2', 'Aswathy Sampath', { role: 'Clinical Psychologist', rawTags: ['addiction', 'depression'], expertise: ['work-related-concerns', 'suicide-self-harm', 'phobias'], qualifications: { roles: ['Clinical Psychologist'], degrees: [] } }),
  person('3', 'Midhun Ramesh', { rawTags: ['anxiety'], expertise: ['relationship-skills'], qualifications: { roles: ['Couples Therapist'], degrees: [] } }),
  person('4', 'Meera Das', { qualifications: { roles: ['Psychiatrist'], degrees: [] }, price: 2200 }),
], vocab);
const free = { 1: { today: true }, 2: { today: false }, 3: { today: false }, 4: { today: false } };
const sources = sourcesOf({ panes: buildFilterPanes(people, vocab), cards: people, availabilityOf: (c) => free[c.id] });
const titles = (text) => ask(text, sources).rows?.map((r) => r.title);

test('nothing, spaces, emojis and symbols leave the ideas up', () => {
  for (const t of ['', '   ', '🙂', '?!', '…']) expect(ask(t, sources).mode).toBe('idle');
});

test('C5: one letter finds topics, then a therapist', () => {
  expect(titles('a')).toEqual(['Anxiety', 'Anger', 'Addiction', 'Aswathy Sampath']);
  expect(ask('a', sources).card).toBeNull();
});

test('C6: a topic, its endings and who helps with it', () => {
  const a = ask('anx', sources);
  expect(a.rows.slice(0, 3).map((r) => r.title)).toEqual(['Anxiety', 'Social anxiety', 'Health anxiety']);
  expect(a.rows[0]).toMatchObject({ sub: 'Worry that won’t switch off', pick: { applied: { condition: ['anxiety'] }, label: { text: 'Anxiety', title: 'Therapists for anxiety' } } });
  expect(a.endings).toEqual({ name: 'anxiety', list: ['at night', 'at work', 'before exams', 'with my partner', 'about health'] });
  expect(a.card.title).toBe('Therapists for anxiety');
  expect(titles('anxiety at night').slice(0, 2)).toEqual(['Anxiety', 'Sleep']);
});

test('C7, C8: a therapist by name; a type with everyone of it', () => {
  expect(titles('mid')).toEqual(['Midhun Ramesh']);
  const c = ask('clin', sources);
  expect(c.rows.map((r) => [r.title, r.sub])).toEqual([['Clinical Psychologist', 'Assessment, diagnosis and treatment']]);
  expect(c.rows[0].pick.applied).toEqual({ type: ['clinical-psychologist'] });
  expect(c.card.title).toBe('All clinical psychologists');
});

test('C9, C10: an everyday word, and Malayalam', () => {
  const t = ask('tension', sources);
  expect(t.rows.map((r) => r.title)).toEqual(['Stress', 'Anxiety', 'Work pressure']);
  expect(t.rows[0].sub).toBe('Many people call this tension');
  expect(t.card).toBeNull();
  const m = ask('ഉറക്കം', sources);
  expect(m.rows.map((r) => r.title)).toEqual(['Sleep', 'Overthinking']);
  expect(m.card).toMatchObject({ title: 'Therapists who speak Malayalam', pick: { applied: { language: ['Malayalam'] } } });
});

test('C11: a slip is put right, and said', () => {
  const a = ask('anxeity', sources);
  expect(a.corrected).toBe('anxiety');
  expect(a.rows[0].title).toBe('Anxiety');
  expect(a.card).toBeNull();
  expect(ask('anxiety', sources).corrected).toBe('');
});

test('C12: a sentence of filters, and taking one away', () => {
  const text = 'free today, speaks tamil';
  const a = ask(text, sources);
  expect(a.mode).toBe('looking');
  expect(a.parts.map((p) => p.label)).toEqual(['Free today', 'Speaks Tamil']);
  expect(a.pick).toMatchObject({ applied: { availability: ['today'], language: ['Tamil'] }, label: { text: 'Free today, speaks Tamil', fits: true } });
  expect(withoutPart(text, a.parts[0])).toBe('speaks tamil');
  expect(withoutPart(text, a.parts[1])).toBe('free today');
  expect(withoutPart('tamil', lookingFor('tamil', sources)[0])).toBe('');
});

test('filters with a type, a price or a topic; a day in a sentence about something else is not one', () => {
  expect(ask('Psychiatrist, free today, under ₹500', sources).pick.applied).toEqual({ type: ['psychiatrists'], availability: ['today'], price: ['under-500'] });
  expect(ask('anxiety tamil', sources).pick.applied).toEqual({ condition: ['anxiety'], language: ['Tamil'] });
  expect(ask('under 1,500', sources).pick.label.title).toBe('Therapists under ₹1,500');
  expect(ask('i cant sleep today', sources)).toMatchObject({ mode: 'results', rows: [{ title: 'Sleep' }] });
});

test('C13: what a long sentence is about', () => {
  const a = ask('my husband and i fight about money every single day', sources);
  expect(a.rows.map((r) => r.title)).toEqual(['Relationship problems', 'Money worries']);
  expect(a.card).toMatchObject({ title: 'Couple therapists', pick: { applied: { type: ['couple-therapist'] } } });
});

test('C17: nothing found offers three topics', () => {
  expect(ask('astrology', sources).mode).toBe('none');
  expect(nothingPicks(sources).map((p) => p.name)).toEqual(['Anxiety', 'Stress', 'Sleep']);
});

test('C20: words of someone at risk come first, whatever else is typed', () => {
  expect(ask('i want to die, free today', sources)).toEqual({ mode: 'crisis' });
  expect(ask('prevention', sources).crisis).toBe(true);
});

test('Koott’s other concerns are found under their own names', () => {
  expect(ask('phob', sources).rows[0]).toMatchObject({ title: 'Phobias', pick: { applied: { expertise: ['phobias'] } } });
});

test('Enter on an exact name', () => {
  expect(exactPick('Psychiatrist', sources).applied).toEqual({ type: ['psychiatrists'] });
  expect(exactPick('stress', sources).applied).toEqual({ expertise: ['stress-management'] });
  expect(exactPick('meera', sources)).toBeNull();
});

test('the ideas: only those that find someone', () => {
  const labels = ideaRows(sources).flat().map((i) => i.label);
  expect(labels).toEqual(expect.arrayContaining(['Anxiety', 'Free today', 'Speaks Tamil', 'Psychiatrist']));
  expect(labels).not.toContain('Loneliness');
  expect(labels).not.toContain('Child psychologist');
});

test('every idea and every topic is a real one', () => {
  const ids = new Set(TOPICS.map((t) => t.id));
  expect(ids.size).toBe(TOPICS.length);
  for (const i of TRY_ROWS.flat()) if (i.topic) expect(ids).toContain(i.topic);
});

test('recent searches of an earlier version still open; a crisis is never one', () => {
  expect(readEntry({ kind: 'concern', id: 'stress-management', label: 'Stress' }).pick.applied).toEqual({ expertise: ['stress-management'] });
  expect(readEntry({ kind: 'expert', id: 'psychiatrists', label: 'Psychiatrist' }).pick.applied).toEqual({ type: ['psychiatrists'] });
  expect(readEntry({ kind: 'concern', id: 'suicide-self-harm', label: 'Suicide & self-harm prevention' })).toBeNull();
  expect(readEntry({ kind: 'query', id: 'i want to die', label: 'i want to die' })).toBeNull();
});

test('a name begun comes before a topic that only has a word like it', () => {
  expect(titles('mee')[0]).toBe('Meera Das');
  expect(titles('mee')).toContain('Social anxiety');
  expect(titles('a').slice(-1)).toEqual(['Aswathy Sampath']); // Figma C5: one letter, the topics first
});

describe('sub-concerns that staff keep under a concern', () => {
  const under = (words) => ({ ...vocab, expertise: vocab.expertise.map((r) => (words[r.value] ? { ...r, keywords: words[r.value] } : r)) });
  const of = (words, cards = people) => sourcesOf({ panes: buildFilterPanes(cards, under(words)), cards });
  const s = of({ 'anxiety-disorders': ['Social anxiety', 'Family anxiety'], phobias: ['Fear of heights'], 'work-related-concerns': ['Office politics'] });
  const found = (text) => ask(text, s).rows?.map((r) => r.title);

  test('lead to the concern, first, also in a sentence, half typed or with a slip', () => {
    for (const t of ['family anxiety', 'help with family anxiety', 'family anx', 'famly anxiety']) expect([t, found(t)[0]]).toEqual([t, 'Anxiety']);
    expect(ask('family anxiety', s)).toMatchObject({ card: { title: 'Therapists for anxiety' }, rows: [{ pick: { applied: { condition: ['anxiety'] } } }] });
    expect(found('fear of heights')[0]).toBe('Phobias');
    expect(found('office politics')[0]).toBe('Work pressure');
  });

  test('a sub-concern that is a topic too: the concern before it', () => {
    expect(found('social anxiety').slice(0, 2)).toEqual(['Anxiety', 'Social anxiety']);
    expect(exactPick('Social Anxiety', s).name).toBe('Anxiety');
    expect(exactPick('Social Anxiety', sources).name).toBe('Social anxiety'); // nothing kept under Anxiety
  });

  test('only the concern gets them, not every topic that opens it', () => {
    expect(s.topics.filter((t) => t.words.includes('family anxiety')).map((t) => t.name)).toEqual(['Anxiety']);
  });

  test('words of someone at risk come first, and a concern nobody helps with leads nowhere', () => {
    expect(ask('suicidal', of({ 'anxiety-disorders': ['suicidal'] })).mode).toBe('crisis');
    expect(of({ phobias: ['Fear of heights'] }, people.filter((c) => c.id !== '2')).topics.some((t) => t.words.includes('fear of heights'))).toBe(false);
  });
});
