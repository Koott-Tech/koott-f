/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, render } from '@testing-library/react';
import NavPendingHint, { NAV_PENDING_ATTR, startsPageMove } from '../NavPendingHint';

jest.mock('next/navigation', () => ({ usePathname: () => '/' }));

const here = new URL('https://koott.in/book-malayali-psychologists?q=a');
const click = (over = {}) => ({ button: 0, defaultPrevented: false, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...over });
const link = (href, attrs = {}) => {
  const a = document.createElement('a');
  if (href != null) a.setAttribute('href', href);
  for (const [k, v] of Object.entries(attrs)) a.setAttribute(k, v);
  return a;
};

describe('startsPageMove (D11.14)', () => {
  it('is a plain click on a same-site link to another path', () => {
    expect(startsPageMove(click(), link('/service-page/irene-mariam'), here)).toBe(true);
    expect(startsPageMove(click(), link('https://koott.in/blog'), here)).toBe(true);
  });

  it('is not a move to this page, an anchor, another site or another scheme', () => {
    expect(startsPageMove(click(), link('/book-malayali-psychologists?q=b'), here)).toBe(false);
    expect(startsPageMove(click(), link('#faq'), here)).toBe(false);
    expect(startsPageMove(click(), link('https://wa.me/918606040400'), here)).toBe(false);
    expect(startsPageMove(click(), link('tel:+918606040400'), here)).toBe(false);
    expect(startsPageMove(click(), link('mailto:care@koott.in'), here)).toBe(false);
  });

  it('is not a new tab, a download, a modifier click or a handled click', () => {
    expect(startsPageMove(click(), link('/blog', { target: '_blank' }), here)).toBe(false);
    expect(startsPageMove(click(), link('/file.pdf', { download: '' }), here)).toBe(false);
    expect(startsPageMove(click({ metaKey: true }), link('/blog'), here)).toBe(false);
    expect(startsPageMove(click({ button: 1 }), link('/blog'), here)).toBe(false);
    expect(startsPageMove(click({ defaultPrevented: true }), link('/blog'), here)).toBe(false);
    expect(startsPageMove(click(), null, here)).toBe(false);
    expect(startsPageMove(click(), link(null), here)).toBe(false);
  });
});

describe('NavPendingHint', () => {
  afterEach(() => document.documentElement.removeAttribute(NAV_PENDING_ATTR));

  it('marks <html> on a click that leaves the page, and clears it when the page is left', () => {
    const { container } = render(
      <>
        <NavPendingHint />
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a plain anchor is what the listener sees */}
        <a href="/blog">Blog</a>
      </>,
    );
    expect(container.querySelector('.km-nav-hint')).toHaveAttribute('aria-hidden', 'true');
    const a = container.querySelector('a');
    a.addEventListener('click', (e) => e.preventDefault());
    act(() => { a.click(); });
    expect(document.documentElement).toHaveAttribute(NAV_PENDING_ATTR);
    act(() => { window.dispatchEvent(new Event('pagehide')); });
    expect(document.documentElement).not.toHaveAttribute(NAV_PENDING_ATTR);
  });
});
