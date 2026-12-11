/** @jest-environment node */
// Story 1.2: koott/one-api-client (eslint/plugin-koott) — outside src/lib/api no
// fetch() to koott-b, no import of the old wrappers, no read of the API URL settings.
//
// The plugin is an ES module and ESLint loads with dynamic imports, which Jest's VM
// can't do, so ESLint's RuleTester runs in a child Node process. It throws on the
// first case that does not behave; the child then exits non-zero with the reason.
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = path.resolve(__dirname, '../../../..');

const TESTER = `
import { RuleTester } from 'eslint';
import koott from './eslint/plugin-koott/index.mjs';
const cases = JSON.parse(process.argv[1]);
const tester = new RuleTester({ languageOptions: { ecmaVersion: 'latest', sourceType: 'module', parserOptions: { ecmaFeatures: { jsx: true } } } });
tester.run('one-api-client', koott.rules['one-api-client'], cases);
console.log('ok');
`;

const run = (cases) => spawnSync(process.execPath, ['--input-type=module', '-e', TESTER, JSON.stringify(cases)], {
  cwd: root, encoding: 'utf8',
});

const err = (messageId, extra = {}) => ({ messageId, ...extra });

const CASES = {
  valid: [
    // Named functions from the sections.
    "import { publicApi } from '@/lib/api/public'; publicApi.blogs.posts();",
    "import { clientApi } from '@/lib/api/client';",
    "import { staffFetch } from '@/lib/api/staff'; staffFetch('/tasks');",
    // koott-f's own routes, static files and outside services are not koott-b.
    "fetch('/api/contact', { method: 'POST' });",
    'fetch(`/api/free-assessments/available-slots?date=${d}`);',
    "fetch('https://api.resend.com/emails');",
    "fetch('/Salary Certificate.pdf');",
    'fetch(CLIENT_ERRORS_PATH);',
    // The site's own URL and Supabase are not the API.
    'const s = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL;',
    'const u = process.env.NEXT_PUBLIC_SUPABASE_URL;',
    'const k = process.env.NEXT_PUBLIC_POSTHOG_KEY;',
    // Something else that happens to be called fetch.
    'router.prefetch(href); cache.fetch(`${API}/x`);',
  ],
  invalid: [
    { code: 'fetch(`${API}/public/psychologists`);', errors: [err('fetch')] },
    { code: "fetch(BACKEND + '/payment/failure', { method: 'POST' });", errors: [err('fetch')] },
    { code: 'const res = await fetch(baseUrl);', errors: [err('fetch')] },
    { code: 'window.fetch(`${apiBase}/analytics/consent`);', errors: [err('fetch')] },
    { code: "import { adminApi } from '@/lib/backendApi';", errors: [err('oldModule')] },
    { code: "import { staffFetch } from '../../lib/staffApi.js';", errors: [err('oldModule')] },
    { code: "import backendApi from '../lib/backendApi';", errors: [err('oldModule')] },
    { code: "import { blogApi } from '@/lib/blogApi';", errors: [err('oldModule')] },
    { code: "import { careerApi } from '@/lib/careerApi';", errors: [err('oldModule')] },
    { code: "import { getContent } from '@/lib/contentApi';", errors: [err('oldModule')] },
    { code: "import { cachedRequest } from '@/lib/requestCache';", errors: [err('oldModule')] },
    { code: "import api from '@/lib/api.js';", errors: [err('oldModule')] },
    { code: "const { clientApi } = await import('@/lib/backendApi');", errors: [err('oldModule')] },
    { code: "const m = require('../lib/staffApi');", errors: [err('oldModule')] },
    { code: 'const API = process.env.NEXT_PUBLIC_API_URL;', errors: [err('env')] },
    { code: "const B = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5001/api';", errors: [err('env')] },
    { code: "const I = process.env['API_INTERNAL_URL'];", errors: [err('env')] },
    { code: 'const I = process.env.BACKEND_INTERNAL_URL;', errors: [err('env')] },
    { code: 'const X = process.env.NEXT_PUBLIC_OTHER_URL;', errors: [err('env')] },
  ],
};

test('koott/one-api-client: RuleTester cases', () => {
  const r = run(CASES);
  expect(r.stderr).toBe('');
  expect(r.status).toBe(0);
  expect(r.stdout.trim()).toBe('ok');
});

test('a case that should fail makes RuleTester fail (the harness is live)', () => {
  const r = run({ valid: ['fetch(`${API}/x`);'], invalid: [] });
  expect(r.status).not.toBe(0);
});

test('the rule is on for src outside src/lib/api and finds nothing there today', () => {
  const LINT = `
import { ESLint } from 'eslint';
const eslint = new ESLint({ cwd: process.argv[1], ruleFilter: ({ ruleId }) => ruleId === 'koott/one-api-client' });
const results = await eslint.lintFiles(['src']);
const hits = results.flatMap((f) => f.messages.filter((m) => m.ruleId === 'koott/one-api-client').map((m) => f.filePath + ':' + m.line));
const probe = await eslint.lintText('fetch(\`\${API}/x\`);', { filePath: process.argv[1] + '/src/components/__probe__.js' });
const inApi = await eslint.lintText('fetch(\`\${API}/x\`);', { filePath: process.argv[1] + '/src/lib/api/__probe__.ts' });
console.log(JSON.stringify({ hits, probe: probe[0].messages.length, inApi: inApi[0].messages.length }));
`;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', LINT, root], { cwd: root, encoding: 'utf8' });
  expect(r.status).toBe(0);
  const out = JSON.parse(r.stdout);
  expect(out.hits).toEqual([]);
  expect(out.probe).toBe(1);
  expect(out.inApi).toBe(0);
}, 120000);
