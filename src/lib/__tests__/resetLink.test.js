/** @jest-environment jsdom */
// Story 5.10: the token of the password email's link leaves the address in <head>, is
// handed over once, and is nowhere else.
import fs from 'node:fs';
import { RESET_LINK_EVENT, isMarked, markLink, resetLinkScript, takeResetToken } from '../resetLink';

const TOKEN = 'made-up-token-0123456789abcdef';
const OTHER = 'second-made-up-token-456789';
const run = () => window.eval(resetLinkScript());
const everything = () => JSON.stringify([
  window.location.href, document.URL, history.state, document.cookie, document.documentElement.outerHTML,
  { ...localStorage }, { ...sessionStorage },
  Object.getOwnPropertyNames(window).filter((k) => /koott/i.test(k)).map((k) => [k, String(window[k])]),
]);

// The browser's Navigation API, as far as the script touches it: the entry the page was
// opened with keeps its full address, and a clean one takes its place in currentEntry.
class Navigation {
  get activation() { return { entry: { key: 'k1', url: `http://localhost/login?next=%2Ffaq#reset=${TOKEN}` }, from: 'before', navigationType: 'push' }; }
  get currentEntry() { return { key: 'k1', url: window.location.href }; }
}

// The script's listeners stay for the life of the page, so it runs once, as on a page.
beforeAll(() => {
  window.navigation = new Navigation();
  history.replaceState({ kept: 1 }, '', `/login?next=%2Ffaq#reset=${TOKEN}`);
  run();
});

it('takes the token out of the address, keeps path, query and history state, and hands it over once', () => {
  expect(window.location.href).toBe('http://localhost/login?next=%2Ffaq');
  expect(history.state).toEqual({ kept: 1 });
  expect(everything()).not.toContain(TOKEN);
  const [take] = Object.getOwnPropertyNames(window).filter((k) => /koott/i.test(k)).map((k) => window[k]);
  expect(takeResetToken()).toBe(TOKEN);
  expect(takeResetToken()).toBeNull();
  expect(take()).toBeNull(); // nor to somebody who kept the function
  expect(Object.getOwnPropertyNames(window).filter((k) => /koott/i.test(k))).toEqual([]);
});

it('answers navigation.activation without the token, with the key Next.js compares', () => {
  const { entry, from, navigationType } = window.navigation.activation;
  expect([entry, from, navigationType]).toEqual([{ key: 'k1', url: 'http://localhost/login?next=%2Ffaq' }, 'before', 'push']);
});

it('the mark for a reload: in the history entry, beside what is there, and out again', () => {
  history.replaceState({ kept: 1 }, '');
  expect(isMarked()).toBe(false);
  markLink(true);
  expect(isMarked()).toBe(true);
  expect(history.state).toMatchObject({ kept: 1 });
  markLink(false);
  expect(isMarked()).toBe(false);
  expect(history.state).toEqual({ kept: 1 });
});

it('a second link in the same tab: the same, and the page is told without the token', async () => {
  const heard = [];
  const later = [];
  // Somebody else's capturing listener, as lib/sheetHistory's.
  window.addEventListener('popstate', () => later.push(window.location.href), { once: true, capture: true });
  window.addEventListener(RESET_LINK_EVENT, (e) => heard.push([e.detail, takeResetToken()]), { once: true });
  window.addEventListener('hashchange', () => later.push(window.location.href), { once: true });
  window.location.hash = `#reset=${OTHER}`;
  await new Promise((r) => { setTimeout(r, 50); });
  expect(heard).toEqual([[undefined, OTHER]]);
  // Whoever listens after the script reads a clean address.
  expect(new Set(later)).toEqual(new Set(['http://localhost/login?next=%2Ffaq']));
  expect(everything()).not.toContain(OTHER);
});

/** The address after the script saw `path`, and what it handed over. */
const open = (path) => {
  history.replaceState(null, '', path);
  window.dispatchEvent(new Event('popstate'));
  return [window.location.pathname + window.location.search + window.location.hash, takeResetToken()];
};

it.each([
  ['empty', '/login#reset='],
  ['no value', '/login#reset'],
  ['cut', '/login#reset=abc'],
  ['very long', `/login#reset=${'a'.repeat(5000)}`],
  ['markup', `/login#reset=${encodeURIComponent('<img src=x onerror=alert(1)>')}`],
  ['a broken escape', '/login#reset=abcdefghijklmnop%E0%A4%A'],
])('a token that is %s is handed over as "" and leaves the address too', (_, path) => {
  expect(open(path)).toEqual(['/login', '']);
});

it('what mail programs do to a link: escaped signs and something added behind it', () => {
  expect(open('/login#reset=made-up%2Dtoken%2D0123456789&x=1')).toEqual(['/login', 'made-up-token-0123456789']);
});

it('leaves every other address alone', () => {
  for (const path of ['/login', '/login?next=%2Ffaq', '/login#top', '/login#resetting=1', `/faq#reset=${TOKEN}`]) {
    expect(open(path)).toEqual([path, null]);
  }
});

it('stands before every other script in <head>', () => {
  const layout = fs.readFileSync('src/app/layout.js', 'utf8');
  const head = layout.slice(layout.indexOf('<head>'));
  expect(head.indexOf('<script')).toBe(head.indexOf('<script dangerouslySetInnerHTML={{ __html: resetLinkScript() }}'));
});
