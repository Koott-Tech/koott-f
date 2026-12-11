/** @jest-environment node */
// Story 11.2 (requirement 8; SF-10, AD-14): koott-f holds no master database key.
// The newsletter sign-up goes through koott-b (publicApi.newsletter.subscribe), so
// SUPABASE_SERVICE_ROLE_KEY is read nowhere: not in src/, not in the env example
// (.env.example, shared outside the repo, when a copy is here), not in the settings
// the e2e builds run with.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(__dirname, '../../../..');
const NAME = 'SUPABASE_SERVICE_ROLE_KEY';
const SKIP = new Set(['node_modules', '__tests__']);

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

describe('no service-role key in koott-f', () => {
  it(`${NAME} appears nowhere in src/`, () => {
    const offenders = walk(path.join(root, 'src'))
      .filter((f) => fs.readFileSync(f, 'utf8').includes(NAME))
      .map((f) => path.relative(root, f));
    expect(offenders).toEqual([]);
  });

  it('nor in the env example or the e2e settings', () => {
    for (const rel of ['.env.example', 'e2e/support/mock/env.mjs', 'jest.env.js']) {
      const file = path.join(root, rel);
      if (!fs.existsSync(file)) continue;
      expect([rel, fs.readFileSync(file, 'utf8').includes(NAME)]).toEqual([rel, false]);
    }
  });

  it('publicApi.newsletter.subscribe is the sign-up', async () => {
    const { publicApi } = await import('../public');
    expect(typeof publicApi.newsletter.subscribe).toBe('function');
  });
});
