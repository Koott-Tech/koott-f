/** @jest-environment node */
/**
 * AD-21: the vendor stays in one file. Feature code reports errors only through
 * lib/observability; pino is imported only by its server half; the browser half
 * never loads pino (or the server half); no vendor SDK anywhere.
 */
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '../../..');
const OBS = path.join(SRC, 'lib/observability');

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return d.name === 'node_modules' ? [] : files(p);
    return /\.(jsx?|tsx?|mjs)$/.test(d.name) ? [p] : [];
  });
}

const importsOf = (text) =>
  [...text.matchAll(/(?:from\s+|import\s*\(\s*|require\s*\(\s*)['"]([^'"]+)['"]/g)].map((m) => m[1]);

test('pino is imported only by lib/observability/server.js', () => {
  const offenders = files(SRC)
    .filter((f) => !f.includes(`${path.sep}__tests__${path.sep}`))
    .filter((f) => importsOf(fs.readFileSync(f, 'utf8')).some((s) => s === 'pino' || s.startsWith('pino/')))
    .map((f) => path.relative(SRC, f));
  expect(offenders).toEqual(['lib/observability/server.js']);
});

test('no vendor error SDK anywhere in src', () => {
  const offenders = files(SRC)
    .filter((f) => importsOf(fs.readFileSync(f, 'utf8')).some((s) => /^@sentry\/|^@aws-sdk\/|^aws-rum-web/.test(s)))
    .map((f) => path.relative(SRC, f));
  expect(offenders).toEqual([]);
});

test('the browser half loads neither pino nor the server half', () => {
  for (const name of ['index.js', 'setting.js']) {
    const specs = importsOf(fs.readFileSync(path.join(OBS, name), 'utf8'));
    expect(specs.filter((s) => /pino|server|node:/.test(s))).toEqual([]);
  }
});

test('only server code imports the server half', () => {
  const offenders = files(SRC)
    .filter((f) => !f.startsWith(OBS))
    .filter((f) => importsOf(fs.readFileSync(f, 'utf8')).some((s) => /observability\/server$/.test(s)))
    .filter((f) => /^\s*['"]use client['"]/.test(fs.readFileSync(f, 'utf8')))
    .map((f) => path.relative(SRC, f));
  expect(offenders).toEqual([]);
});
