/** @jest-environment node */
// Parallel AWS story 9.2: the list of the site's settings is always right, and the build command
// refuses a wrong one before it builds.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const ask = (expression, input) => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e',
  `const s = await import('./deploy/release/settings.mjs'); const given = ${JSON.stringify(input ?? null)}; console.log(JSON.stringify(${expression}));`], { cwd: root, encoding: 'utf8' }));
const { SETTINGS, NOT_SETTINGS, WHO, ENVIRONMENTS } = ask('{ ...s }');
const problems = (environment, when, values) => ask('s.problems(...given)', [environment, when, values]);
const names = (when) => SETTINGS.filter((s) => s.when === when).map((s) => s.name).sort();

/** The names the site's own code reads, tests left out. */
const readInCode = () => {
  const files = execFileSync('git', ['ls-files', 'src', 'next.config.mjs'], { cwd: root, encoding: 'utf8' }).split('\n')
    .filter((f) => /\.(js|jsx|ts|tsx|mjs)$/.test(f) && !/__tests__|__fixtures__|\.test\./.test(f) && fs.existsSync(path.join(root, f)));
  return [...new Set(files.flatMap((f) => [...read(f).matchAll(/process\.env(?:\.|\[['"])([A-Z][A-Z0-9_]*)/g)].map((m) => m[1])))];
};

const STAGING = {
  NEXT_PUBLIC_API_URL: 'https://api.staging.example/api', NEXT_PUBLIC_SITE_URL: 'https://staging.example', NEXT_PUBLIC_APP_URL: 'https://staging.example',
  NEXT_PUBLIC_ALLOW_INDEXING: 'false', NEXT_PUBLIC_GOOGLE_SIGN_IN: 'direct', NEXT_PUBLIC_DEMO_MEDIA: 'true', NEXT_PUBLIC_ERROR_TRACKING: 'on',
};
const PRODUCTION = { ...STAGING, NEXT_PUBLIC_SITE_URL: 'https://www.koott.in', NEXT_PUBLIC_ALLOW_INDEXING: 'true', NEXT_PUBLIC_DEMO_MEDIA: 'false', SITE_ADDRESSES: 'main … portal …' };

describe('the list', () => {
  it('has every setting the code reads, and none it does not read', () => {
    const inCode = readInCode();
    const listed = SETTINGS.map((s) => s.name);
    expect(inCode.filter((n) => !listed.includes(n) && !(n in NOT_SETTINGS))).toEqual([]);
    expect(listed.filter((n) => !inCode.includes(n))).toEqual([]);
    expect(new Set(listed).size).toBe(listed.length);
  });

  it('says of each what it does, who supplies it and which environment needs it', () => {
    expect(SETTINGS.filter((s) => !s.doc || !WHO.includes(s.who) || !Array.isArray(s.needed) || s.needed.some((e) => !ENVIRONMENTS.includes(e))).map((s) => s.name)).toEqual([]);
  });

  it('keeps secrets out of the image, and gives the build exactly what the Dockerfile takes', () => {
    expect(SETTINGS.filter((s) => s.secret && s.when !== 'run')).toEqual([]);
    expect(SETTINGS.filter((s) => /SECRET|API_KEY|PASSWORD|TOKEN/.test(s.name) && !s.secret)).toEqual([]);
    expect(names('run').filter((n) => n.startsWith('NEXT_PUBLIC_'))).toEqual([]);
    const taken = [...read('Dockerfile').matchAll(/^ARG ([A-Z0-9_]+)/gm)].map((m) => m[1]).filter((n) => n !== 'KOOTT_GIT_COMMIT').sort();
    expect(names('build')).toEqual(taken);
  });
});

describe('the check of an environment', () => {
  it('passes complete settings', () => {
    expect(problems('staging', 'build', STAGING)).toEqual([]);
    expect(problems('production', 'build', PRODUCTION)).toEqual([]);
    expect(problems('staging', 'build', { ...STAGING, NEXT_PUBLIC_ENABLE_DEV_PAGES: 'google-sign-in' })).toEqual([]);
  });

  it('names what is missing, and an empty value is missing', () => {
    expect(problems('staging', 'run', { SESSION_COOKIE_NAME: 'koott_staging', REVALIDATE_SECRET: ' ' }))
      .toEqual([{ name: 'CONTACT_RELAY_SECRET', problem: 'is missing' }, { name: 'REVALIDATE_SECRET', problem: 'is missing' }]);
    expect(problems('production', 'run', {}).map((p) => p.name)).toEqual(['SESSION_COOKIE_NAME', 'SITE_CALL_SECRET', 'CONTACT_RELAY_SECRET', 'REVALIDATE_SECRET']);
  });

  it('asks for Supabase only while Google sign-in goes through it', () => {
    const { NEXT_PUBLIC_GOOGLE_SIGN_IN: _, ...rest } = STAGING;
    expect(problems('staging', 'build', { ...rest, NEXT_PUBLIC_GOOGLE_SIGN_IN: 'supabase' }).map((p) => p.name)).toEqual(['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY']);
  });

  it.each([
    ['staging that search engines may list', 'staging', { NEXT_PUBLIC_ALLOW_INDEXING: 'true' }, 'NEXT_PUBLIC_ALLOW_INDEXING'],
    ['production that names another address as its own', 'production', { NEXT_PUBLIC_SITE_URL: 'https://koott.in' }, 'NEXT_PUBLIC_SITE_URL'],
    ['production with placeholder stories', 'production', { NEXT_PUBLIC_DEMO_MEDIA: 'true' }, 'NEXT_PUBLIC_DEMO_MEDIA'],
    ['the pages for developers', 'staging', { NEXT_PUBLIC_ENABLE_DEV_PAGES: 'true' }, 'NEXT_PUBLIC_ENABLE_DEV_PAGES'],
    ['the sign-in test page in production', 'production', { NEXT_PUBLIC_ENABLE_DEV_PAGES: 'google-sign-in' }, 'NEXT_PUBLIC_ENABLE_DEV_PAGES'],
    ['a word the setting does not have', 'staging', { NEXT_PUBLIC_ERROR_TRACKING: 'yes' }, 'NEXT_PUBLIC_ERROR_TRACKING'],
    ['a misspelt name', 'staging', { NEXT_PUBLIC_GA_ENABLE: 'true' }, 'NEXT_PUBLIC_GA_ENABLE'],
  ])('refuses %s', (_, environment, change, name) => {
    expect(problems(environment, 'build', { ...(environment === 'staging' ? STAGING : PRODUCTION), ...change }).map((p) => p.name)).toEqual([name]);
  });
});

describe('the build command', () => {
  const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  const build = (args, env = STAGING) => {
    const r = spawnSync(process.execPath, ['deploy/release/build-image.mjs', '--check', ...args], { cwd: root, encoding: 'utf8', env: { PATH: process.env.PATH, HOME: process.env.HOME, ...env } });
    return { code: r.status, said: r.stderr };
  };

  it('takes an environment and a commit', () => {
    expect(build(['--environment', 'staging', '--commit', head])).toEqual({ code: 0, said: expect.stringContaining(head.slice(0, 7)) });
  });

  it.each([
    ['no environment', ['--commit', head], 'which environment'],
    ['an unknown environment', ['--environment', 'demo', '--commit', head], 'which environment'],
    ['no commit', ['--environment', 'staging'], 'which commit'],
    ['a branch instead of a commit', ['--environment', 'staging', '--commit', 'HEAD'], 'which commit'],
    ['a commit that is not here', ['--environment', 'staging', '--commit', '0'.repeat(40)], 'no commit'],
    ['another processor', ['--environment', 'staging', '--commit', head, '--platform', 'linux/386'], '--platform'],
  ])('refuses %s', (_, args, words) => {
    expect(build(args)).toEqual({ code: 1, said: expect.stringContaining(words) });
  });

  it('names a wrong setting without its value', () => {
    const { code, said } = build(['--environment', 'staging', '--commit', head], { ...STAGING, NEXT_PUBLIC_ERROR_TRACKING: 'not-to-be-shown' });
    expect(code).toBe(1);
    expect(said).toContain('NEXT_PUBLIC_ERROR_TRACKING must be one of');
    expect(said).not.toContain('not-to-be-shown');
  });
});
