// Story 1.1: the style guard (eslint/plugin-koott) makes a new raw hex colour,
// !important or <style dangerouslySetInnerHTML> outside src/styles/ a lint
// error, and its allow-list (eslint/style-guard-allowlist.json) may only shrink.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = path.resolve(__dirname, '../../..');
const list = JSON.parse(fs.readFileSync(path.join(root, 'eslint/style-guard-allowlist.json'), 'utf8'));

// The totals when the list was recorded (2026-12-11; lowered in story 3.1 when
// Home moved onto CSS Modules). Lower these when the list shrinks; never raise them.
const RECORDED = { 'no-raw-colour': 2997, 'no-important': 4228, 'no-injected-style': 67 };
const RECORDED_FILES = 139;

// ESLint loads the flat config with a dynamic import, which Jest's VM can't do:
// lint in a child Node process with the project's config, koott/* rules only.
const LINT = `
import { ESLint } from 'eslint';
let code = '';
for await (const chunk of process.stdin) code += chunk;
const eslint = new ESLint({ cwd: process.argv[1], ruleFilter: ({ ruleId }) => ruleId.startsWith('koott/') });
const [result] = await eslint.lintText(code, { filePath: process.argv[2] });
console.log(JSON.stringify(result.messages.map((m) => m.ruleId || m.message)));
`;
const lint = async (code, file = 'src/components/__guard_probe__.jsx') => {
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', LINT, root, path.join(root, file)], { cwd: root, input: code, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr);
  return JSON.parse(r.stdout);
};

describe('style guard', () => {
  test('a new component may not add a raw colour, !important or an injected <style>', async () => {
    const ids = await lint(`
      export default function Card() {
        return (
          <div style={{ color: '#1C241F' }} className="bg-[#fff] p-4">
            <style dangerouslySetInnerHTML={{ __html: '.x{color:red!important}' }} />
          </div>
        );
      }
    `);
    expect(ids.filter((r) => r === 'koott/no-raw-colour')).toHaveLength(2);
    expect(ids).toContain('koott/no-important');
    expect(ids).toContain('koott/no-injected-style');
  }, 60_000);

  test('token-based code passes', async () => {
    const ids = await lint(`
      export const Card = () => <div className="bg-k-surface-raised text-k-text-primary" style={{ color: 'var(--color-k-text-brand)' }} />;
      export const link = <a href="#faq">FAQ</a>;
      export const rupee = '&#8377;';
    `);
    expect(ids).toEqual([]);
  }, 60_000);

  test('src/styles/ is not guarded', async () => {
    expect(await lint(`export const x = '#1C241F !important';`, 'src/styles/__probe__.js')).toEqual([]);
  }, 60_000);

  test('the allow-list only shrinks', () => {
    for (const [rule, n] of Object.entries(list.totals)) expect(n).toBeLessThanOrEqual(RECORDED[rule]);
    expect(Object.keys(list.files).length).toBeLessThanOrEqual(RECORDED_FILES);
    // The totals line matches the entries.
    for (const rule of Object.keys(RECORDED)) {
      const sum = Object.values(list.files).reduce((s, f) => s + (f[rule] || 0), 0);
      expect(sum).toBe(list.totals[rule]);
    }
  });

  test('every allow-listed file still exists', () => {
    const missing = Object.keys(list.files).filter((f) => !fs.existsSync(path.join(root, f)));
    expect(missing).toEqual([]);
  });
});
