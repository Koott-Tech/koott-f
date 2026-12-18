/**
 * Story 7.2 requirement 4: no public page draws the old therapist cards. No file
 * under src/app/ (the staff portals aside) imports TherapistCarousel (deleted
 * with the CMS pages' old sections) or the old components/TherapistCard; the
 * public pages draw TherapistRow (components/sections) instead.
 * components/TherapistCard stays for KoottHome and lib/therapistCards (held: Home).
 */
import fs from 'node:fs';
import path from 'node:path';

const APP = path.join(process.cwd(), 'src', 'app');

/** The staff portals: their own cards are theirs to change. */
const STAFF = ['admin', 'staff', 'staff-login', 'superadmin', 'psychologist', 'finance', 'hr', 'operations', 'tasks'];

const OLD = /from\s+['"](@\/components\/|(\.\.\/)+components\/)(TherapistCarousel|TherapistCard)['"]|import\(\s*['"]@\/components\/(TherapistCarousel|TherapistCard)['"]/;

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : files(p);
    return /\.(jsx?|tsx?)$/.test(e.name) ? [p] : [];
  });
}

describe('old therapist cards stay off the public pages', () => {
  test('no file under src/app/ (staff portals aside) imports TherapistCarousel or the old TherapistCard', () => {
    const publicFiles = files(APP).filter((f) => !STAFF.includes(path.relative(APP, f).split(path.sep)[0]));
    expect(publicFiles.length).toBeGreaterThan(50);
    const offenders = publicFiles.filter((f) => OLD.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(APP, f));
    expect(offenders).toEqual([]);
  });

  test('TherapistCarousel is gone', () => {
    expect(fs.existsSync(path.join(process.cwd(), 'src', 'components', 'TherapistCarousel.jsx'))).toBe(false);
  });

  test('the check catches an import', () => {
    expect(OLD.test("import TherapistCard from '@/components/TherapistCard';")).toBe(true);
    expect(OLD.test("import X from '../../components/TherapistCarousel'")).toBe(true);
    expect(OLD.test("import { TherapistRow } from '@/components/sections/TherapistRow';")).toBe(false);
  });
});
