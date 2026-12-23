/**
 * Keeps the open cookie banner out of the way (story 6.2, requirement 7). It measures the
 * page and tells the stylesheets, on <html>:
 *
 *   data-k-cookies          present while the banner is open
 *   --k-cookies-foot        px a bar at the foot of the window takes: the banner stands on it
 *   --k-cookies-top         px from the window's foot to the banner's top: the WhatsApp button
 *                           and the toast move above it
 *   data-k-cookies-room, --k-cookies-room   px of room at the end of the page, so its end can
 *                           be scrolled clear of the banner. Under the page, or, when the page
 *                           ends in its own bar (data-k-kb-bar="end"), above that bar, where
 *                           the page's stylesheet puts it
 *
 * The banner, the button and the toast move by transform, so nothing counts as a layout shift.
 */

import { KB_BAR_ATTR } from '@/lib/useKeyboardInset';

/** A bar this close to the foot of the window counts as standing at it: Careers' card floats 12
    above, and on a short page rests a little higher. */
const AT_FOOT = 64;

const GAP = 12; // between the end of the page and the banner

const root = () => document.documentElement;
let banner = null;
let room = 0; // the room the page has now
let frame = 0;

/** The height the bars at the foot of the window take, measured from the foot. */
function footHeight() {
  const heights = [...document.querySelectorAll(`[${KB_BAR_ATTR}]`)].map((bar) => {
    const { top, bottom, height } = bar.getBoundingClientRect();
    const stands = height > 0 && bottom >= window.innerHeight - AT_FOOT
      && ['fixed', 'sticky'].includes(getComputedStyle(bar).position);
    return stands ? window.innerHeight - top : 0;
  });
  return Math.max(0, ...heights);
}

function setRoom(wanted) {
  // Less room would pull a page that is scrolled to its end down: wait until it is scrolled up.
  const lastScroll = Math.max(0, root().scrollHeight - room + wanted - window.innerHeight);
  if (wanted >= room || window.scrollY <= lastScroll) room = wanted;
  const above = document.querySelector(`[${KB_BAR_ATTR}="end"]`);
  document.body.style.paddingBottom = room && !above ? `${room}px` : '';
  root().style.setProperty('--k-cookies-room', `${room}px`);
  root().toggleAttribute('data-k-cookies-room', room > 0);
}

function place() {
  frame = 0;
  if (banner) {
    const foot = footHeight();
    root().style.setProperty('--k-cookies-foot', `${foot}px`);
    const top = Math.ceil(window.innerHeight - banner.getBoundingClientRect().top);
    root().style.setProperty('--k-cookies-top', `${top}px`);
    setRoom(top - Math.floor(foot) + GAP);
  } else {
    setRoom(0);
    if (!room) window.removeEventListener('scroll', schedule);
  }
}

function schedule() {
  if (!frame) frame = window.requestAnimationFrame(place);
}

/** Stand `element` clear of the page while it is open; returns the function that ends it. */
export function placeBanner(element) {
  banner = element;
  root().setAttribute('data-k-cookies', '');
  const size = new ResizeObserver(schedule);
  size.observe(element);
  const page = new MutationObserver(schedule); // bars come and go with the page and its steps
  page.observe(document.body, { childList: true, subtree: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('scroll', schedule, { passive: true });
  place();
  return () => {
    banner = null;
    size.disconnect();
    page.disconnect();
    window.removeEventListener('resize', schedule);
    ['--k-cookies-foot', '--k-cookies-top'].forEach((name) => root().style.removeProperty(name));
    root().removeAttribute('data-k-cookies');
    place();
  };
}
