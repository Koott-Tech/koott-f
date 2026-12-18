import ABOUT_DEFAULTS from '@/data/aboutContent';
import { ABOUT_H1, ABOUT_V3 } from '@/data/aboutV3';
import { aboutFromStored } from '@/lib/aboutContent';

// Story 6.1 req 3: the published site_about over About v3, field by field.
const clone = (v) => JSON.parse(JSON.stringify(v));

describe('aboutFromStored', () => {
  test('nothing stored, or not an object: v3 as drawn', () => {
    expect(aboutFromStored(null)).toBe(ABOUT_V3);
    expect(aboutFromStored('x')).toBe(ABOUT_V3);
    expect(aboutFromStored([])).toBe(ABOUT_V3);
  });

  test('the editor’s built-in values count as unset: a seeded page still shows v3', () => {
    expect(aboutFromStored(clone(ABOUT_DEFAULTS))).toEqual(ABOUT_V3);
  });

  test('a changed mission line shows in the hero; the h1 never follows it', () => {
    const out = aboutFromStored({ mission: { title: '  Care that feels close  ' } });
    expect(out.hero.mission).toBe('Care that feels close');
    expect(out.hero.title).toBe('About Koott');
    expect(ABOUT_H1).toBe('Our mission is to make mental health care feel closer, calmer, and more human');
  });

  test('changed stats replace the numbers; empty or broken ones fall back', () => {
    const out = aboutFromStored({ trust: { stats: [{ value: '40K', caption: 'Hours' }, { value: '', caption: 'x' }, 7] } });
    expect(out.stats.items).toEqual([{ value: '40K', label: 'Hours' }]);
    expect(aboutFromStored({ trust: { stats: [{ value: '' }] } }).stats.items).toBe(ABOUT_V3.stats.items);
  });

  test('advisors: a known name keeps v3’s role, focus and chips; a new one gets the stored role or none', () => {
    const out = aboutFromStored({
      advisors: {
        title: 'Our advisors',
        people: [
          { name: 'Aswathy Sambath', photo: 'https://static.wixstatic.com/a.webp', bio: 'New bio.' },
          { name: 'New Person', photo: 'javascript:alert(1)', bio: '' },
          { name: '' },
        ],
      },
    });
    expect(out.advisors.title).toBe('Our advisors');
    expect(out.advisors.people).toHaveLength(2);
    const [known, fresh] = out.advisors.people;
    const v3 = ABOUT_V3.advisors.people.find((p) => p.name === 'Aswathy Sambath');
    expect(known).toMatchObject({ role: v3.role, focus: v3.focus, chips: v3.chips, photo: 'https://static.wixstatic.com/a.webp', bio: 'New bio.' });
    expect(fresh).toMatchObject({ role: null, focus: null, chips: [], photo: null, bio: null });
    expect(aboutFromStored({ advisors: { role: 'Advisor' } }).advisors.people.every((p) => p.role === 'Advisor')).toBe(true);
  });

  test('leadership: heading, line, founder and team rows; unsafe photos dropped', () => {
    const out = aboutFromStored({
      leadership: {
        title: 'Our team',
        lead: 'We care.',
        founder: { name: 'F', role: 'Founder', photo: '//evil.example/x.png' },
        people: [{ name: 'A', role: 'Lead', photo: '/design/about/join.webp' }, { role: 'no name' }],
      },
    });
    expect(out.leadership).toEqual({
      title: 'Our team',
      lead: 'We care.',
      founder: { name: 'F', role: 'Founder', photo: null },
      people: [{ name: 'A', role: 'Lead', photo: '/design/about/join.webp' }],
    });
  });

  test('fields with no v3 block leave the page as drawn', () => {
    const out = aboutFromStored({ story: { title: 'x', paragraphs: ['y'] }, closing: { title: 'z' }, trust: { title: 't', photo: 'https://a.b/c.png' } });
    expect(out).toEqual(ABOUT_V3);
  });
});
