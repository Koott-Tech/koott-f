/** @jest-environment node */
// Story 10.1 (requirement 5; AD-11): in koott-f, supabase-js is imported by one
// module, lib/api/auth (Google sign-in through Supabase's provider until it is
// retired). lib/supabaseClient.js is gone, and so is lib/supabaseAdmin.js: the
// newsletter sign-up goes through koott-b (story 11.2, AD-14), so koott-f holds no
// master key and nothing else may import supabase-js.
import fs from 'node:fs';
import path from 'node:path';

const src = path.resolve(__dirname, '../../..');
const ALLOWED = new Set(['lib/api/auth.ts']);
const CODE = /\.(m?[jt]sx?|cjs)$/;
const IMPORTS_SUPABASE = /(?:from\s*|import\s*\(\s*|require\s*\(\s*|import\s+)['"]@supabase\/supabase-js(?:\/[^'"]*)?['"]/;

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '__tests__') continue;
      walk(full, out);
    } else if (CODE.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe('supabase-js stays in lib/api/auth', () => {
  it('no other file in src/ imports @supabase/supabase-js', () => {
    const offenders = walk(src)
      .map((f) => path.relative(src, f).split(path.sep).join('/'))
      .filter((rel) => !ALLOWED.has(rel))
      .filter((rel) => IMPORTS_SUPABASE.test(fs.readFileSync(path.join(src, rel), 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('lib/api/auth is the module that does', () => {
    expect(IMPORTS_SUPABASE.test(fs.readFileSync(path.join(src, 'lib/api/auth.ts'), 'utf8'))).toBe(true);
  });

  it('lib/supabaseClient.js and lib/supabaseAdmin.js are gone; the newsletter route only relays to koott-b', () => {
    expect(fs.existsSync(path.join(src, 'lib/supabaseClient.js'))).toBe(false);
    expect(fs.existsSync(path.join(src, 'lib/supabaseAdmin.js'))).toBe(false);
    // Story U1 (no address stops working): POST /api/newsletter/subscribe answers
    // again, as a relay to koott-b's sign-up. It holds no key and no supabase-js.
    const relay = fs.readFileSync(path.join(src, 'app/api/newsletter/subscribe/route.js'), 'utf8');
    expect(relay).not.toMatch(/supabase|SERVICE_ROLE/i);
    expect(relay).toMatch(/publicApi\.relay\.newsletter/);
  });

  it('the check sees every way of importing it', () => {
    for (const line of [
      "import { createClient } from '@supabase/supabase-js';",
      'const { createClient } = require("@supabase/supabase-js");',
      "const mod = await import('@supabase/supabase-js');",
      "import '@supabase/supabase-js';",
      "export { createClient } from '@supabase/supabase-js';",
    ]) expect(IMPORTS_SUPABASE.test(line)).toBe(true);
    expect(IMPORTS_SUPABASE.test("const url = 'https://x.supabase.co/storage';")).toBe(false);
  });
});
