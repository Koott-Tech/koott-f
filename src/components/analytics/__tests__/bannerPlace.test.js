/** @jest-environment jsdom */
// Story 6.2, requirement 7: above a bar at the foot, room at the end of the page, and no
// jump when the room goes. jsdom draws nothing, so the boxes are given; the browser tests
// (e2e/conversions/cookie-banner) measure the real ones.
import '@testing-library/jest-dom';
import { placeBanner } from '../bannerPlace';

const root = document.documentElement;
const v = (name) => root.style.getPropertyValue(name);
const boxOf = (el, top, height) => { el.getBoundingClientRect = () => ({ top, height, bottom: top + height }); return el; };
const scrollTo = (y) => { window.scrollY = y; window.dispatchEvent(new Event('scroll')); };

let banner; let end;
beforeEach(() => {
  window.requestAnimationFrame = (fn) => { fn(); return 0; };
  global.ResizeObserver = class { observe() {} disconnect() {} };
  window.innerHeight = 800;
  window.scrollY = 0;
  document.body.innerHTML = '<div id="banner"></div>';
  // The page is 2,000 tall plus whatever room it was given.
  Object.defineProperty(root, 'scrollHeight', { configurable: true, get: () => 2000 + (parseFloat(v('--k-cookies-room')) || 0) });
  banner = boxOf(document.getElementById('banner'), 588, 200); // 12 above the foot
});
afterEach(() => { end?.(); scrollTo(0); });

const bar = (position, top, height, value = '') => {
  const el = document.createElement('div');
  el.setAttribute('data-k-kb-bar', value);
  el.style.position = position;
  document.body.append(boxOf(el, top, height));
  return el;
};

test('no bar: at the foot, the page gets the banner\'s height at its end, and all of it goes again', () => {
  end = placeBanner(banner);
  expect(root).toHaveAttribute('data-k-cookies');
  expect(v('--k-cookies-foot')).toBe('0px');
  expect(v('--k-cookies-top')).toBe('212px');
  expect(document.body.style.paddingBottom).toBe('224px');
  end();
  expect(root).not.toHaveAttribute('data-k-cookies');
  expect(document.body.style.paddingBottom).toBe('');
  expect(v('--k-cookies-top')).toBe('');
});

test.each([
  ['fixed at the foot', 'fixed', 720, 80, '80px'],
  ['stuck 12 above it', 'sticky', 720, 68, '80px'],
  ['a card in the page that happens to end there', 'static', 720, 80, '0px'],
  ['stuck, but scrolled up with the page', 'sticky', 400, 68, '0px'],
])('a bar %s', (_, position, top, height, foot) => {
  bar(position, top, height);
  end = placeBanner(banner);
  expect(v('--k-cookies-foot')).toBe(foot);
});

test('a page that ends in its own bar gets the room above it, not under it', () => {
  bar('sticky', 720, 80, 'end');
  end = placeBanner(banner);
  expect(document.body.style.paddingBottom).toBe('');
  expect(root).toHaveAttribute('data-k-cookies-room');
  expect(v('--k-cookies-room')).not.toBe('0px');
});

test('closed at the very end of the page: the room stays until the visitor scrolls up, so nothing jumps', () => {
  end = placeBanner(banner);
  scrollTo(2000 + 224 - 800);
  end();
  expect(document.body.style.paddingBottom).toBe('224px');
  scrollTo(1300);
  expect(document.body.style.paddingBottom).toBe('224px');
  scrollTo(1200);
  expect(document.body.style.paddingBottom).toBe('');
});
