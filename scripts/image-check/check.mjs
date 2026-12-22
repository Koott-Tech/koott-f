#!/usr/bin/env node
/**
 * Checks a built koott-f image (story 1.3). About a minute.
 *
 *   npm run check:image -- <image> --given <value> [--given <value> …]
 *
 *   --given   a value the image was built with that would otherwise be refused: an address
 *             (NEXT_PUBLIC_API_URL, NEXT_PUBLIC_SITE_URL, …) or a public key.
 *
 * Exit 0 when every check holds:
 *   contents    every layer: only the server, its packages, the built files and public/; no .env,
 *               test, git or key file; no secret by pattern; not root; nothing of Vercel's but
 *               Next itself; and in what this repository built, no address outside
 *               addresses.json and --given
 *   running     read-only disk, no extra rights, 1 GB: healthy with koott-b down; the main pages
 *               answer 200; the built copy of a page with koott-b's data is never shown, not at the
 *               start, not once the page is dropped from memory, not after a restart; a therapist
 *               edited in koott-b shows after POST /api/revalidate; the pages are the same for a
 *               signed-in visitor; pictures come from the API this container was given and not the
 *               one it was built with; an address that cannot be decoded is a 400; SIGTERM ends it
 *
 * koott-b is the mock of e2e/support/mock, started here on a free port. The containers and the
 * network are named koott-f-image-check*, publish on 127.0.0.1 only, and are removed at the end,
 * whatever happens. Every value below is made up.
 */
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { SESSION_COOKIE, sessionToken } from '../../e2e/support/mock/session.mjs';
import { startMockServer } from '../../e2e/support/mock/server.mjs';
import { THERAPISTS, slugOf } from '../../e2e/support/mock/fixtures/therapists.mjs';
import { USERS } from '../../e2e/support/mockBackend.mjs';
import { badFile, givenAddresses, secretsIn, unknownAddresses, vercelIn } from './rules.mjs';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { given: { type: 'string', multiple: true, default: [] } } });
const IMAGE = positionals[0];
if (!IMAGE) {
  process.stderr.write('Usage: npm run check:image -- <image> --given <value built with> …\n');
  process.exit(1);
}

const NAME = 'koott-f-image-check';
const NET = 'koott-f-image-check-net';
const SECRET = 'made-up-value-revalidate';
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

/** docker, never throwing: { code, out } with stdout and stderr together. */
const docker = (...args) => new Promise((resolve) => {
  execFile('docker', args, { maxBuffer: 256e6 }, (err, stdout, stderr) => resolve({ code: err ? err.code : 0, out: `${stdout}${stderr}` }));
});
const must = async (...args) => {
  const r = await docker(...args);
  if (r.code !== 0) throw new Error(`docker ${args.slice(0, 4).join(' ')}: ${r.out.slice(-400)}`);
  return r.out.trim();
};
async function until(what, fn, ms = 60000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const got = await fn();
    if (got) return got;
    await wait(250);
  }
  throw new Error(`timed out waiting for ${what}`);
}

let failed = 0;
function check(what, ok, detail = '') {
  if (!ok) failed += 1;
  process.stdout.write(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail === '' ? '' : `: ${detail}`}\n`);
}
const few = (list) => (list.length ? `${list.slice(0, 12).join(', ')}${list.length > 12 ? ` and ${list.length - 12} more` : ''}` : '');

// ── contents ─────────────────────────────────────────────────────────────────
async function contents() {
  const [info] = JSON.parse(await must('image', 'inspect', IMAGE));
  const { User, Entrypoint, Cmd, Env, Healthcheck, Labels } = info.Config;
  check('user is not root', /^[1-9]\d*(:|$)/.test(User), User);
  check('node starts with no shell around it', !(Entrypoint || []).length && Cmd[0] === 'node', JSON.stringify(Cmd));
  check('health check on /health', /\/health/.test(JSON.stringify(Healthcheck?.Test || '')));
  const names = Env.map((e) => e.split('=')[0]);
  const expected = ['PATH', 'NODE_VERSION', 'YARN_VERSION', 'NEXT_TELEMETRY_DISABLED', 'NODE_ENV', 'PORT', 'HOSTNAME', 'KOOTT_GIT_COMMIT'];
  check('image settings', names.every((n) => expected.includes(n)), names.join(', '));
  const history = await must('history', '--no-trunc', '--format', '{{.CreatedBy}}', IMAGE);
  check('no secret in the build history', !secretsIn(history, values.given).length);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'koott-f-image-'));
  try {
    const tar = (...args) => execFileSync('tar', args, { maxBuffer: 256e6 }).toString();
    await must('save', '-o', path.join(dir, 'image.tar'), IMAGE);
    tar('-xf', path.join(dir, 'image.tar'), '-C', dir);
    fs.rmSync(path.join(dir, 'image.tar'));
    const { Layers } = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'))[0];
    const given = givenAddresses(values.given);
    const bad = []; const secrets = []; const addresses = new Map(); const vercel = [];
    let files = 0; let read = 0; let own = 0;
    Layers.forEach((layer, i) => {
      const list = tar('-tf', path.join(dir, layer)).split('\n').filter((f) => f && !f.endsWith('/')).map((f) => f.replace(/^\.?\//, ''));
      files += list.length;
      bad.push(...list.filter(badFile));
      if (!list.some((f) => f.startsWith('app/'))) return;
      const to = path.join(dir, `layer-${i}`);
      fs.mkdirSync(to);
      tar('-xf', path.join(dir, layer), '-C', to);
      list.filter((f) => f.startsWith('app/')).forEach((f) => {
        const full = path.join(to, f);
        if (!fs.lstatSync(full).isFile()) return;
        read += 1;
        const text = fs.readFileSync(full, 'latin1');
        secretsIn(text, values.given).forEach((kind) => secrets.push(`${f} (${kind})`));
        if (f.startsWith('app/node_modules/')) return;
        own += 1;
        if (vercelIn(text)) vercel.push(f);
        unknownAddresses(text, given).forEach((a) => addresses.set(a, f));
      });
      fs.rmSync(to, { recursive: true });
    });
    check(`${Layers.length} layers, ${files} files: none that should not be there`, !bad.length, few(bad));
    check(`no secret in the ${read} files of /app`, !secrets.length, few(secrets));
    check(`no address in the ${own} built files but the known ones and those given`, !addresses.size, few([...addresses].map(([a, f]) => `${a} (${f})`)));
    check('no Vercel service in the built files', !vercel.length, few(vercel));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  return Labels?.['org.opencontainers.image.revision'] || '';
}

// ── running ──────────────────────────────────────────────────────────────────
const PAGES = [
  '/', '/book-malayali-psychologists', `/service-page/${slugOf(THERAPISTS[0])}`, '/plans-pricing', '/services', '/experts',
  '/anxiety-treatment', '/assessments', '/blog', '/event-list', '/jobs', '/videos', '/about-us', '/faq', '/get-in-touch',
  '/privacy-policy', '/login', '/staff-login', '/robots.txt', '/sitemap.xml',
];
const TAGS = ['therapists', 'blog', 'events', 'careers', 'plans', 'pages'];

async function running(revision) {
  // koott-b first as a closed port: the site has to be healthy without it.
  const linux = process.platform === 'linux';
  const host = linux ? '0.0.0.0' : '127.0.0.1';
  let mock = await startMockServer({ port: 0, host, log: false });
  const { port } = mock.server.address();
  await mock.close();
  mock = null;
  const internal = `http://host.docker.internal:${port}`;

  await must('network', 'create', NET);
  await must('run', '-d', '--pull', 'never', '--name', NAME, '--network', NET, '--add-host', 'host.docker.internal:host-gateway',
    '--read-only', '--tmpfs', '/app/.next/cache:uid=1000,gid=1000,mode=0755,size=128m', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges',
    '--pids-limit', '200', '--memory', '1g', '--memory-swap', '1g', '-p', '127.0.0.1::3000',
    '-e', `API_INTERNAL_URL=${internal}/api`, '-e', `REVALIDATE_SECRET=${SECRET}`, IMAGE);
  const address = async () => `http://${(await must('port', NAME, '3000/tcp')).split('\n')[0]}`;
  let base = await address();
  const get = (p, init) => fetch(`${base}${p}`, { redirect: 'manual', ...init });
  const text = async (p, init) => (await get(p, init)).text();
  try {
    const state = await until('the health check', async () => {
      const s = await must('inspect', '-f', '{{.State.Status}} {{.State.Health.Status}}', NAME);
      if (/^exited/.test(s)) throw new Error(`the container stopped: ${(await docker('logs', NAME)).out.slice(-1000)}`);
      return /healthy$/.test(s) && !/unhealthy$/.test(s) ? s : null;
    });
    const health = await get('/health');
    const body = await health.json();
    check('read-only, not root, 1 GB, koott-b down: healthy', state === 'running healthy' && health.status === 200);
    check('/health names the commit of the build, uncached', body.status === 'ok' && body.commit === (revision.slice(0, 7) || 'unknown')
      && health.headers.get('cache-control') === 'no-store', JSON.stringify(body));
    check('a picture while koott-b is down is a 502', (await get('/api/images/static-files/e2e.png')).status === 502);

    mock = await startMockServer({ port, host, log: false });
    const t = THERAPISTS.find((x) => x.first_name === 'Joseph');
    const LISTING = '/book-malayali-psychologists';
    const shown = (rupees) => rupees.toLocaleString('en-IN');
    // Nobody has refreshed it yet, and the build could not reach koott-b.
    const first = await text(LISTING);
    check('the first visitor after a start gets koott-b\'s data, not the page as built', first.includes(t.name) && first.includes(shown(t.price)));

    const refresh = (tags, secret = SECRET) => get('/api/revalidate', {
      method: 'POST', headers: { 'x-revalidate-secret': secret, 'content-type': 'application/json' }, body: JSON.stringify({ tags }),
    });
    check('the refresh hook refuses a wrong secret and takes the right one', (await refresh(TAGS, 'wrong')).status === 401 && (await refresh(TAGS)).status === 200);

    const wrong = [];
    for (const p of PAGES) { const r = await get(p); if (r.status !== 200) wrong.push(`${p} ${r.status}`); await r.arrayBuffer(); }
    check(`${PAGES.length} main pages answer 200`, !wrong.length, few(wrong));

    const intro = 'https://media.invalid/edited-intro.mp3';
    const before = await text('/');
    const lists = before.includes(t.name) && !before.includes(intro);
    const put = await fetch(`http://127.0.0.1:${port}/api/admin/psychologists/${t.id}`, {
      method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ voice_intro_url: intro }),
    });
    const kept = !(await text('/')).includes(intro);
    await refresh(['therapists']);
    const shows = await until('the edit on the home page', async () => (await text('/')).includes(intro), 15000).catch(() => false);
    check('an edited therapist shows after the refresh, with no build', put.status === 200 && lists && kept && shows,
      `listed ${lists}, unchanged before the refresh ${kept}, changed after it ${shows}`);

    // A new price: refreshed, then its page dropped from memory by other pages, then a restart.
    const [was, now, later] = [t.price, 1777, 1888];
    const has = async (rupees) => { const page = await text(LISTING); return page.includes(shown(rupees)) && page.includes(t.name); };
    t.price = now;
    await refresh(['therapists']);
    const fresh = await has(now);
    const inMemory = (await get(LISTING)).headers.get('x-nextjs-cache');
    for (let i = 0; i < 1000; i += 10) {
      await Promise.all(Array.from({ length: 10 }, (_, k) => text(`/service-page/nobody-${i + k}`)));
    }
    const again = await get(LISTING);
    const dropped = again.headers.get('x-nextjs-cache');
    const right = (await again.text()).includes(shown(now));
    check('a refreshed price is still right once its page was dropped from memory', fresh && inMemory === 'HIT' && dropped === 'MISS' && right,
      `after the refresh ${fresh}, then ${inMemory}, after 1,000 other pages ${dropped}, right ${right}`);
    t.price = later;
    await must('restart', NAME);
    base = await address();
    await until('the site after a restart', async () => (await get('/health').catch(() => null))?.ok);
    check('after a restart, with no refresh, the first visitor gets today\'s price', await has(later));
    t.price = was;

    const broken = [];
    for (const p of ['/a%', '/service-page/%FF', '/api/images/static-files/a%.png']) {
      const s = await must('exec', NAME, 'node', '-e', `require('http').get({ port: 3000, path: '${p}' }, (r) => console.log(r.statusCode))`);
      if (s !== '400') broken.push(`${p} ${s}`);
    }
    check('an address that cannot be decoded is a 400', !broken.length, few(broken));

    const cookie = `${SESSION_COOKIE}=${sessionToken(USERS.client)}`;
    const differ = [];
    for (const p of ['/', '/book-malayali-psychologists', '/plans-pricing', '/profile/sessions']) {
      const [anyone, person] = [await text(p), await text(p, { headers: { cookie } })];
      if (anyone !== person || person.includes(USERS.client.email)) differ.push(p);
    }
    check('pages are the same for a signed-in visitor', !differ.length, few(differ));

    const place = async (headers) => JSON.stringify(await (await get('/api/geo', { headers })).json());
    const [cf, vc, none] = [await place({ 'CloudFront-Viewer-Country': 'IN', 'CloudFront-Viewer-City': 'Kochi', 'x-vercel-ip-country': 'AE' }),
      await place({ 'x-vercel-ip-country': 'AE', 'x-vercel-ip-city': 'Dubai' }), await place({})];
    check('/api/geo: CloudFront, else Vercel, else nulls', cf === '{"country":"IN","city":"Kochi"}' && vc === '{"country":"AE","city":"Dubai"}'
      && none === '{"country":null,"city":null}', `${cf} ${vc} ${none}`);

    const picture = await get('/api/images/static-files/e2e.png');
    const seen = [...picture.headers].map(([k, v]) => `${k}: ${v}`).join('\n');
    check('a picture comes from the API this container was given, and its address does not show',
      picture.status === 200 && picture.headers.get('content-type') === 'image/png' && !seen.includes(`:${port}`) && !seen.includes('host.docker.internal'));
    const old = await get('/api/images/manual-bookings/p.png');
    check('a private bucket\'s old link still gets its 308', old.status === 308 && old.headers.get('location') === '/api/files/manual-bookings/p.png');
    const climbed = await must('exec', NAME, 'node', '-e',
      "require('http').get({ port: 3000, path: '/api/images/%2e%2e/public/psychologists' }, (r) => console.log(r.statusCode))");
    check('/api/images does not reach the rest of the API', climbed === '404', climbed);
    const sized = [];
    for (const from of ['/api/images/static-files/e2e.png', '/logo.png', '/logo.png']) {
      const r = await get(`/_next/image?url=${encodeURIComponent(from)}&w=256&q=75`);
      await r.arrayBuffer();
      sized.push(`${r.status} ${r.headers.get('x-nextjs-cache')}`);
    }
    check('pictures are resized, and kept', sized[0].startsWith('200') && sized[1].startsWith('200') && sized[2] === '200 HIT', sized.join(', '));

    const memory = Number(await must('exec', NAME, 'cat', '/sys/fs/cgroup/memory.peak'));
    process.stdout.write(`     peak memory ${Math.round(memory / 1048576)} MB\n`);
    const logs = (await docker('logs', NAME)).out;
    const complaints = logs.split('\n').filter((l) => /EROFS|EACCES|ENOENT|MODULE_NOT_FOUND|Failed to (write|update)|unhandled|standalone/i.test(l));
    check('no line in its log about the disk or a missing file', !complaints.length, few(complaints));

    const from = Date.now();
    await must('kill', '-s', 'TERM', NAME);
    const code = Number(await must('wait', NAME));
    check('SIGTERM ends it within 10 s', [0, 143].includes(code) && Date.now() - from < 10000, `exit ${code} after ${Date.now() - from} ms`);
  } finally {
    if (failed) process.stdout.write(`${(await docker('logs', '--tail', '40', NAME)).out}\n`);
    if (mock) { mock.server.closeAllConnections(); await mock.close(); }
  }
}

const tidy = async () => { await docker('rm', '-f', '-v', NAME); await docker('network', 'rm', NET); };
try {
  await tidy();
  await running(await contents());
} catch (err) {
  failed += 1;
  process.stdout.write(`FAIL ${err.stack || err}\n`);
} finally {
  await tidy();
}
process.stdout.write(failed ? `\n${failed} failed\n` : '\nall held\n');
process.exitCode = failed ? 1 : 0;
