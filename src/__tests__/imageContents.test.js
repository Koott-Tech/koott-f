/** @jest-environment node */
// Story 1.3: what may enter the site's image and how it runs. .dockerignore is an allow-list,
// the base is pinned by version and digest, and every public setting the code reads can be
// given at build. `npm run check:image -- <image>` checks a built image.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(__dirname, '../..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const rules = read('.dockerignore').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
const dockerfile = read('Dockerfile');
const lines = dockerfile.split('\n').filter((l) => !l.startsWith('#'));
const code = (dir) => fs.readdirSync(path.join(root, dir), { recursive: true })
  .filter((f) => /\.(js|jsx|ts|tsx|mjs)$/.test(f) && !/__(tests|fixtures)__|\.test\./.test(f))
  .map((f) => read(path.join(dir, f)));

it('.dockerignore leaves everything out, names what goes in, and takes settings and tests out again', () => {
  expect(rules[0]).toBe('*');
  expect(rules.filter((r) => r.startsWith('!'))).toEqual([
    '!package.json', '!package-lock.json', '!next.config.mjs', '!postcss.config.mjs', '!tsconfig.json', '!jsconfig.json',
    '!public/**', '!src/**',
  ]);
  const last = rules.slice(rules.findLastIndex((r) => r.startsWith('!')) + 1);
  expect(last).toEqual(expect.arrayContaining(['**/.env*', '**/.git*', '**/__tests__', '**/__fixtures__', '**/*.test.*']));
});

it('pins its one base image by version and digest, Node 26', () => {
  const from = dockerfile.match(/^FROM .*$/gm);
  expect(from[0]).toMatch(/^FROM node:26\.\d+\.\d+-[a-z]+-slim@sha256:[0-9a-f]{64} AS base$/);
  from.slice(1).forEach((l) => expect(l).toMatch(/^FROM base\b/));
});

it('starts node directly, as a user that is not root, with a health check on /health', () => {
  expect(lines).toContain('USER 1000:1000');
  expect(lines).toContain('ENTRYPOINT []');
  expect(lines).toContain('CMD ["node", "server.js"]');
  expect(dockerfile).toMatch(/^HEALTHCHECK [^\n]*\\\n\s+CMD \["node", "-e", "fetch\(`http:\/\/127\.0\.0\.1:\$\{process\.env\.PORT\}\/health`\)/m);
});

it('every public setting the code reads is a build argument, with the list of addresses, and nothing else is', () => {
  const used = [...code('src'), read('next.config.mjs')].flatMap((s) => s.match(/process\.env\.NEXT_PUBLIC_[A-Z_]+/g) || []);
  const args = lines.filter((l) => l.startsWith('ARG ')).map((l) => l.slice(4).split('=')[0]);
  expect(args).toEqual([...new Set(used.map((u) => u.slice('process.env.'.length)))].sort().concat('SITE_ADDRESSES', 'KOOTT_GIT_COMMIT'));
});

it('no build argument has a value of its own, so a forgotten one is not replaced quietly', () => {
  expect(lines.filter((l) => /^ARG .*=/.test(l))).toEqual(['ARG KOOTT_GIT_COMMIT=""']);
});

it('the site holds no storage link: pictures come from public/ or /api/images', () => {
  const found = code('src').flatMap((s) => s.match(/https?:\/\/[a-z0-9]{20}\.supabase\.co[^\s"'`]*/g) || []);
  expect(found.map((u) => u.slice(0, 40))).toEqual([]);
});
