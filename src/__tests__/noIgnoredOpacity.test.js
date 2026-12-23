/** @jest-environment node */
// Story 5.5: this Tailwind version ignores bg-opacity-*, so "bg-black bg-opacity-50" is fully black. Write bg-black/50.
import { execFileSync } from 'node:child_process';
import path from 'node:path';

test('no class that is meant to be see-through is ignored', () => {
  const root = path.resolve(__dirname, '../..');
  let found = '';
  try {
    found = execFileSync('grep', ['-rnE', '(bg|text|border)-opacity-[0-9]', 'src', '--include=*.jsx', '--include=*.js', '--include=*.tsx', '--exclude-dir=__tests__'], { cwd: root, encoding: 'utf8' });
  } catch (e) {
    if (e.status !== 1) throw e; // 1 = nothing found
  }
  expect(found).toBe('');
});
