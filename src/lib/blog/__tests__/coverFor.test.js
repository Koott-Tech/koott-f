import fs from 'fs';
import path from 'path';
import { coverFor, coverTopic, COVERS } from '@/lib/blog/coverFor';
import { toRow } from '@/components/features/blog/cards';

describe('coverFor (D11.11)', () => {
  test('every cover is a small webp in public/', () => {
    for (const p of Object.values(COVERS)) {
      const file = path.join(process.cwd(), 'public', p);
      expect(fs.existsSync(file)).toBe(true);
      expect(fs.statSync(file).size).toBeLessThan(80 * 1024);
    }
  });

  test('the title decides first, specific topics before general ones', () => {
    expect(coverTopic('OCD vs Perfectionism – Are They the Same or Different?')).toBe('ocd');
    expect(coverTopic('Adult ADHD Test: Signs, Symptoms and the 6-Question ASRS Screener')).toBe('focus');
    expect(coverTopic('5 Stages of Grief: Understanding the Grieving Process After Loss')).toBe('grief');
    expect(coverTopic('Teen Depression: Signs, Causes, and How Parents Can Help')).toBe('family');
    expect(coverTopic('Postpartum Depression: Signs, Causes, Symptoms, and Treatment for New Mothers')).toBe('women');
    expect(coverTopic('Digital Detox: A Wellness Trend or a Mental Health Reset?')).toBe('addiction');
    expect(coverTopic('Work Burnout: Signs, Causes, and How to Recover')).toBe('work');
    expect(coverTopic('How to Stop a Panic Attack: 5 Simple Steps That Can Help')).toBe('anxiety');
    expect(coverTopic('Low Self-Esteem: Why You Never Feel Good Enough')).toBe('esteem');
    expect(coverTopic('Signs of a Toxic Relationship')).toBe('couple');
  });

  test('then categories and tags (strings or refs); else the calm one', () => {
    expect(coverTopic({ title: 'Panic Attack' })).toBe('anxiety');
    expect(coverTopic({ title: 'Long term illness', categories: ['Stress Management'] })).toBe('stress');
    expect(coverTopic({ title: 'A note', category_refs: [{ name: 'Sleep Disorders' }] })).toBe('sleep');
    expect(coverTopic({ title: 'A note', tags: ['PTSD'] })).toBe('heal');
    expect(coverFor({ title: 'What is crisis intervention?' })).toBe('/design/home6/articles/calm.webp');
    expect(coverFor(undefined)).toBe('/design/home6/articles/calm.webp');
  });

  test('blog cards show the cover, not the imported photo', () => {
    expect(toRow({ slug: 'ocd-self-test', title: 'OCD Self-Test', featured_image_url: '/api/images/x.webp' }).image)
      .toBe('/design/blog/covers/ocd.webp');
  });
});
