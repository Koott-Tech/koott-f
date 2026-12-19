import fs from 'fs';
import path from 'path';
import { homeCoverFor, HOME_COVERS } from '@/components/features/home/homeCoverFor';
import { COVERS } from '@/lib/blog/coverFor';

describe('homeCoverFor (D11.17)', () => {
  test('every blog topic has a Home photo on disk', () => {
    expect(Object.keys(HOME_COVERS).sort()).toEqual(Object.keys(COVERS).sort());
    Object.values(HOME_COVERS).forEach((src) => {
      expect(fs.existsSync(path.join(process.cwd(), 'public', src))).toBe(true);
    });
  });

  test('picks the photo for the post’s topic, calm otherwise', () => {
    expect(homeCoverFor('Work burnout: signs and how to recover')).toBe('/design/home-articles/work.webp');
    expect(homeCoverFor({ title: 'OCD Self-Test: Are These Habits OCD or Just Preferences?' })).toBe('/design/home-articles/ocd.webp');
    expect(homeCoverFor('What therapy is like')).toBe('/design/home-articles/calm.webp');
    expect(homeCoverFor(undefined)).toBe('/design/home-articles/calm.webp');
  });
});
