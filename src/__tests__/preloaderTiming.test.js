/** @jest-environment jsdom */
/**
 * D9.1 (19 Dec): the preloader's order, run from the inline script in
 * app/layout.js. The wipe starts only once the logo is painted, and the curtain
 * lifts only after the wipe has ended, held 300 ms, and Home is ready; the 8 s
 * cap still lifts it whatever happens.
 */
import fs from 'node:fs';
import path from 'node:path';

const layout = fs.readFileSync(path.join(process.cwd(), 'src/app/layout.js'), 'utf8');
const at = layout.indexOf("const LOADER_ID = 'initial-loader'");
const script = layout.slice(layout.lastIndexOf('__html: `', at) + '__html: `'.length, layout.indexOf('`,', at));

function mount() {
  document.documentElement.className = '';
  document.body.className = '';
  document.body.innerHTML = `
    <div id="initial-loader"></div>
    <div id="koott-splash"><div class="kl-mark">
      <span class="kl-logo kl-logo-faded"><img src="a.svg"><img src="b.svg"></span>
      <span class="kl-logo kl-logo-full"><img src="c.svg"><img src="d.svg"></span>
    </div></div>`;
  sessionStorage.clear();
  delete window.__koottReady;
  new Function(script)();
}

const loaded = () => document.body.classList.contains('loaded');
const wiping = () => document.documentElement.classList.contains('kl-wipe');
const full = () => document.querySelector('.kl-logo-full');
async function advance(ms) {
  for (let t = 0; t < ms; t += 16) {
    await jest.advanceTimersByTimeAsync(16);
  }
}

beforeEach(() => { jest.useFakeTimers({ now: 0 }); });
afterEach(() => { jest.useRealTimers(); });

test('the wipe starts after the logo is painted, and Home being ready does not cut it short', async () => {
  mount();
  expect(wiping()).toBe(false); // not before a frame has painted the faded logo
  window.dispatchEvent(new Event('koott:ready')); // Home is ready at once
  await advance(100);
  expect(wiping()).toBe(true);
  await advance(1300); // well past the old 1200 ms minimum, the wipe still running
  expect(loaded()).toBe(false);
  full().dispatchEvent(new Event('animationend'));
  await advance(250);
  expect(loaded()).toBe(false); // the hold
  await advance(100);
  expect(loaded()).toBe(true);
});

test('a page that is ready later than the wipe lifts as soon as it is ready', async () => {
  mount();
  await advance(100);
  full().dispatchEvent(new Event('animationend'));
  await advance(2000);
  expect(loaded()).toBe(false);
  window.dispatchEvent(new Event('koott:ready'));
  await advance(20);
  expect(loaded()).toBe(true);
});

test('without animationend (a hidden tab) the clock ends the wipe', async () => {
  mount();
  window.dispatchEvent(new Event('koott:ready'));
  await advance(2200); // start (two frames) + 1400 + 600 + 300 hold ≈ 2340
  expect(loaded()).toBe(false);
  await advance(200);
  expect(loaded()).toBe(true);
});

test('the safety cap lifts it at 8 s even if Home never becomes ready', async () => {
  mount();
  await advance(7900);
  expect(loaded()).toBe(false);
  await advance(150);
  expect(loaded()).toBe(true);
});

test('second visit in the session: no splash, no wait', async () => {
  sessionStorage.setItem('koott_splash_seen', '1');
  document.documentElement.className = '';
  document.body.className = '';
  new Function(script)();
  expect(document.documentElement.classList.contains('splash-done')).toBe(true);
  expect(window.__koottSplashHold).toBe(false);
});
