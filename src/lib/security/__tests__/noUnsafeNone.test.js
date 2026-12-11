/** @jest-environment node */
// Story 10.6 (requirement 1; SF-08): no page loosens COOP. The Google sign-in popup
// hands its result over on a same-origin BroadcastChannel (lib/googleSignInChannel),
// so /auth/callback needs no exception: 10.2's per-path exception (its path list and
// its headers() helper, e0cf905) is gone and must not come back. The words are built
// here so this file does not match itself.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(__dirname, '../../../..');
const TEXT = /\.(m?[jt]sx?|cjs|json|md|css|html|txt|ya?ml)$/;
const NEEDLES = [['unsafe', 'none'].join('-'), ['POPUP', 'RETURN', 'PATHS'].join('_'), ['popup', 'Return', 'Headers'].join('')];

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'test-results') continue;
      walk(full, out);
    } else if (TEXT.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe('no COOP exception anywhere', () => {
  const files = [...walk(path.join(root, 'src')), path.join(root, 'next.config.mjs'), ...walk(path.join(root, 'e2e'))];

  it.each(NEEDLES)('no file in src/, next.config.mjs or e2e/ says %s', (needle) => {
    const offenders = files
      .filter((f) => fs.readFileSync(f, 'utf8').includes(needle))
      .map((f) => path.relative(root, f).split(path.sep).join('/'));
    expect(offenders).toEqual([]);
  });

  it('lib/security/csp exports no popup-return exception', async () => {
    const csp = await import('@/lib/security/csp');
    expect(Object.keys(csp).filter((name) => /popup/i.test(name))).toEqual([]);
  });
});
