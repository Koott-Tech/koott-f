/** @jest-environment node */
// The guard in front of the beta's journeys. jest.config.js leaves e2e/ out, so by name:
//   npx jest --testPathIgnorePatterns /node_modules/ --testMatch '**/e2e/beta/__tests__/*.test.js'
import { ALLOWED_HOSTS, allowedUrl, readSettings, refuseLiveKey, refuseRecording } from '../settings.mjs';

const SITE_PASSWORD = 'made-up site word';
const DEMO_USERS_PASSWORD = 'made-up sign-in word';
const good = {
  BETA_URL: 'https://beta.koott.in', SITE_PASSWORD, DEMO_USERS_PASSWORD,
  BETA_THERAPIST: 'one-sample@therapists.koott.invalid', BETA_OTHER_THERAPIST: 'two-sample@therapists.koott.invalid',
};
const local = { ...good, BETA_URL: 'http://localhost:3970', BETA_API_URL: 'http://localhost:3971', SITE_PASSWORD: '' };
const said = (fn) => { try { fn(); } catch (error) { return error.message; } return null; };

test('four hosts and no more', () => {
  expect(ALLOWED_HOSTS).toEqual(['beta.koott.in', 'api.beta.koott.in', 'localhost', '127.0.0.1']);
});

test.each([
  'https://www.koott.in', 'https://koott.in', 'https://mykoott.com', 'https://www.mykoott.com', 'https://api.koott.in', 'https://api.mykoott.com', 'https://media.koott.in',
  'https://koott.onrender.com', 'https://koott-f.vercel.app', 'https://abc.supabase.co', 'https://koott.wixsite.com', 'https://www.wix.com', 'https://demo.koott.in', 'https://media.beta.koott.in',
  // Look like the beta, or like this Mac, and are not
  'https://beta.koott.in.example.com', 'https://beta.koott.in@www.koott.in', 'https://www.koott.in/beta.koott.in', 'https://www.koott.in?beta.koott.in', 'https://www.koott.in#@beta.koott.in',
  'https://xbeta.koott.in', 'https://beta-koott.in', 'https://beta.koott.in.', 'https://BETA.koott.in.', 'https://WWW.KOOTT.IN', 'https://www.koott.in.', 'https://www.koott.in:443',
  'https://localhost.koott.in', 'http://localhost@www.koott.in', 'http://[::1]:3970', 'http://0.0.0.0:3970', 'https://bеta.koott.in' /* a Cyrillic e */,
  // The beta, written in a way that is not meant
  'http://beta.koott.in', 'https://beta.koott.in:8443', 'https://someone:word@beta.koott.in', 'https://someone@beta.koott.in', 'ftp://beta.koott.in', 'ftp://localhost', 'beta.koott.in', '', 'javascript:alert(1)',
])('refused: %s', (address) => {
  for (const name of ['BETA_URL', 'BETA_API_URL']) {
    const words = said(() => allowedUrl(address, name));
    expect(words).toMatch(new RegExp(`^${name} `));
    if (address) expect(words).not.toContain(address);
  }
  expect(said(() => readSettings({ ...good, BETA_URL: address }))).toMatch(/^BETA_URL /);
});

test.each([['https://beta.koott.in', 'https://beta.koott.in'], ['https://BETA.Koott.in/', 'https://beta.koott.in'], ['https://beta.koott.in:443', 'https://beta.koott.in'], [' https://beta.koott.in ', 'https://beta.koott.in']])('the beta: %j', (address, site) => {
  expect(readSettings({ ...good, BETA_URL: address })).toMatchObject({ site, api: 'https://api.beta.koott.in/api', local: false, slug: 'one-sample', sitePassword: SITE_PASSWORD, standIn: null, fileWait: false });
});

test('on this Mac: the API must be named, no site password is asked for or kept', () => {
  expect(readSettings(local)).toMatchObject({ site: 'http://localhost:3970', api: 'http://localhost:3971/api', local: true, sitePassword: '' });
  expect(readSettings({ ...local, SITE_PASSWORD }).sitePassword).toBe('');
  expect(said(() => readSettings({ ...local, BETA_API_URL: '' }))).toMatch(/^BETA_API_URL is not set/);
  expect(readSettings({ ...local, BETA_API_URL: 'http://localhost:3971/api', BETA_STAND_IN_URL: 'http://localhost:3972' })).toMatchObject({ api: 'http://localhost:3971/api', standIn: 'http://localhost:3972' });
});

test('one site is never beside the API of another', () => {
  expect(said(() => readSettings({ ...good, BETA_API_URL: 'http://localhost:3971' }))).toMatch(/^BETA_API_URL is refused/);
  expect(said(() => readSettings({ ...good, BETA_API_URL: 'https://beta.koott.in' }))).toMatch(/^BETA_API_URL is refused/);
  expect(said(() => readSettings({ ...good, BETA_API_URL: 'https://api.koott.in' }))).toMatch(/^BETA_API_URL is refused/);
  expect(said(() => readSettings({ ...local, BETA_API_URL: 'https://api.beta.koott.in' }))).toMatch(/^BETA_API_URL is refused/);
  expect(said(() => readSettings({ ...good, BETA_URL: 'https://api.beta.koott.in' }))).toMatch(/^BETA_URL is refused/);
  expect(said(() => readSettings({ ...good, BETA_STAND_IN_URL: 'http://localhost:3972' }))).toMatch(/^BETA_STAND_IN_URL is only for localhost/);
});

test.each(['/book', '\\@www.koott.in', '/?x=1', '/#x'])('an address with a page is refused: %s', (rest) => {
  expect(said(() => readSettings({ ...good, BETA_URL: `https://beta.koott.in${rest}` }))).toMatch(/^BETA_URL must be the address alone/);
});

test.each(['BETA_URL', 'SITE_PASSWORD', 'DEMO_USERS_PASSWORD', 'BETA_THERAPIST', 'BETA_OTHER_THERAPIST'])('%s missing: named, and no value of another one', (name) => {
  for (const nothing of [undefined, '', '  ']) {
    const words = said(() => readSettings({ ...good, [name]: nothing }));
    expect(words).toMatch(new RegExp(`^${name} is not set`));
    for (const value of [SITE_PASSWORD, DEMO_USERS_PASSWORD]) expect(words).not.toContain(value);
  }
});

test.each(['someone@gmail.com', 'someone@koott.in', 'someone@invalid.com', 'someone@example.test.com', 'someone@notexample.test', 'a@b.invalid,c@koott.in', 'a@x.invalid\nb@koott.in', 'nobody'])('only made-up people sign in: %j', (address) => {
  for (const name of ['BETA_CLIENT', 'BETA_ADMIN', 'BETA_FINANCE', 'BETA_MARKETING', 'BETA_THERAPIST', 'BETA_OTHER_THERAPIST']) {
    const words = said(() => readSettings({ ...good, [name]: address }));
    expect(words).toMatch(new RegExp(`^${name} is not a made-up person`));
    expect(words).not.toContain(address);
  }
});

test('the two therapists are two people, and names can be given', () => {
  expect(said(() => readSettings({ ...good, BETA_OTHER_THERAPIST: good.BETA_THERAPIST }))).toMatch(/same person/);
  expect(said(() => readSettings({ ...good, BETA_THERAPIST_SLUG: '../admin' }))).toMatch(/^BETA_THERAPIST_SLUG/);
  expect(readSettings({ ...good, BETA_ADMIN: 'admin@example.test', BETA_THERAPIST_SLUG: 'three' })).toMatchObject({ slug: 'three', people: { admin: 'admin@example.test', client: 'demo.client@demo.koott.invalid' } });
});

test('a live key opens nothing and is not repeated', () => {
  expect(() => refuseLiveKey('rzp_test_madeup')).not.toThrow();
  for (const key of ['rzp_live_madeup', 'RZP_LIVE_madeup', '', undefined, 'madeup rzp_test_']) {
    const words = said(() => refuseLiveKey(key));
    expect(words).toMatch(/Nothing was paid/);
    if (key) expect(words).not.toContain(key);
  }
});

const start = (...more) => ['node', 'playwright', 'test', '-c', 'playwright.beta.config.mjs', ...more];

test.each([['--trace=on'], ['--trace', 'on'], ['--reporter=html'], ['--add-reporter=html'], ['--ui'], ['--debug'], ['--retries=2'], ['--workers=4'], ['-j4'], ['-xj4'], ['--browser=firefox'],
  ['-c', 'playwright.config.mjs'], ['--config=playwright.config.mjs'], ['--headed', '--output=x'], ['-g', 'pays', '--trace=on'], ['a b']])('refused behind npm run beta: %j %j', (...flags) => {
  expect(said(() => refuseRecording(start(...flags), {}))).toMatch(/refused here/);
});

test('another way of starting is refused; the usual ones and a worker process are not', () => {
  for (const argv of [['node', 'playwright', 'test-server'], ['node', 'playwright', 'test'], ['node', 'playwright', 'test', '-c', 'x.mjs']]) expect(said(() => refuseRecording(argv, {}))).toMatch(/refused here/);
  for (const flags of [[], ['--headed'], ['--list'], ['-x', '-g', 'pays --and moves', '1-booking'], ['e2e/beta/1-booking.beta.mjs']]) expect(() => refuseRecording(start(...flags), {})).not.toThrow();
  expect(() => refuseRecording(['node', 'worker.js'], {})).not.toThrow();
});

test.each(['DEBUG', 'PWDEBUG', 'PW_TEST_REPORTER', 'PW_TEST_CONNECT_WS_ENDPOINT', 'SELENIUM_REMOTE_URL', 'NODE_USE_ENV_PROXY'])('%s is refused', (name) => {
  expect(said(() => refuseRecording([], { [name]: '1' }))).toMatch(new RegExp(`^${name} is set`));
});

test('Node may not be told to use a proxy either', () => {
  expect(said(() => refuseRecording([], { NODE_OPTIONS: '--use-env-proxy' }))).toMatch(/^NODE_OPTIONS is set/);
  expect(() => refuseRecording([], { NODE_OPTIONS: '--max-old-space-size=4096' })).not.toThrow();
});
