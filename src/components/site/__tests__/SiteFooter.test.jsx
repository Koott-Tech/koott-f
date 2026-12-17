/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DEFAULT_FOOTER } from '@/data/footerConfig';
import { SiteFooterView as SiteFooter } from '../SiteFooter';

// Story 2.1, requirement 4 (the view since story 2.2; with no content it draws
// today's footer, which the server footer falls back to), drawn since 17 Dec as
// the 12 Dec Figma's Home footer (8077:30608): every live footer link keeps a
// place (live href, live words in sentence case) under headed sections, email
// and WhatsApp come from lib/contact, and it is a <footer> landmark with no h1
// and no JSON-LD.

const norm = (s) => s.toLowerCase().replace(/\s+/g, ' ').trim();

describe('SiteFooter', () => {
  test("a <footer> landmark with Figma's white footer wordmark linking home", () => {
    render(<SiteFooter />);
    const footer = screen.getByRole('contentinfo');
    const home = within(footer).getByRole('link', { name: 'Koott home' });
    expect(home).toHaveAttribute('href', '/');
    const imgs = home.querySelectorAll('img');
    expect(imgs).toHaveLength(1);
    expect(imgs[0]).toHaveAttribute('src', '/design/logo/wordmark-footer.svg');
    expect(within(footer).queryByText('Private online counselling in Malayalam.')).not.toBeInTheDocument();
  });

  test('a section per Find help group, then About Koott, none of them h1', () => {
    render(<SiteFooter />);
    const footer = screen.getByRole('contentinfo');
    const top = within(footer).getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(top).toEqual(['Experts', 'Conditions', 'Services', 'About Koott']);
    expect(within(footer).queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
    expect(footer.querySelector('h1')).toBeNull();
  });

  test("every link in today's live footer keeps a place, with its live href and words", () => {
    render(<SiteFooter />);
    const footer = screen.getByRole('contentinfo');
    const links = within(footer).getAllByRole('link').map((a) => ({ text: norm(a.textContent), name: a.getAttribute('aria-label'), href: a.getAttribute('href') }));
    const live = [
      ...DEFAULT_FOOTER.columns.flatMap((c) => c.links),
      ...DEFAULT_FOOTER.lowerColumns.flatMap((c) => c.links),
      DEFAULT_FOOTER.join,
      DEFAULT_FOOTER.sitemap,
    ];
    const missing = live.filter((l) => !links.some((a) => a.href === l.href && a.text === norm(l.label)));
    expect(missing).toEqual([]);
    for (const s of DEFAULT_FOOTER.socials) {
      expect(links).toContainEqual(expect.objectContaining({ name: s.label, href: s.href }));
    }
  });

  test('the legal links and then the sitemap sit in the Legal list; "+35 more" is a chip', () => {
    render(<SiteFooter />);
    const legal = within(screen.getByRole('list', { name: 'Legal' })).getAllByRole('link').map((a) => a.textContent);
    expect(legal[0]).toBe('Terms & conditions');
    expect(legal[legal.length - 1]).toBe('Sitemap');
    expect(screen.getByRole('link', { name: '+35 more conditions' }).className).toMatch(/more/);
  });

  test('the words are in sentence case', () => {
    render(<SiteFooter />);
    for (const label of ['Clinical psychologists', 'Panic attacks', 'Terms & conditions', "Help – FAQ's", 'Join us', 'Sitemap', 'Adult ADHD']) {
      expect(screen.getByRole('link', { name: label })).toBeInTheDocument();
    }
    expect(screen.queryByText('TERMS & CONDITIONS')).not.toBeInTheDocument();
  });

  test('email and the WhatsApp number from lib/contact; no Chat with us pill', () => {
    render(<SiteFooter />);
    expect(screen.getByRole('link', { name: 'care@koott.in' })).toHaveAttribute('href', 'mailto:care@koott.in');
    const wa = screen.getByRole('link', { name: 'WhatsApp +91 86060 40400' });
    expect(wa.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/918606040400\?text=/);
    expect(wa).toHaveTextContent('+91 86060 40400');
    expect(screen.queryByRole('link', { name: 'Chat with us' })).not.toBeInTheDocument();
  });

  test('copyright, the company and address, the crisis notice and Tele-MANAS', () => {
    render(<SiteFooter />);
    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByText(DEFAULT_FOOTER.copyright.replace(/^©\s*/, ''), { exact: false })).toBeInTheDocument();
    expect(within(footer).getByText(DEFAULT_FOOTER.crisis)).toBeInTheDocument();
    expect(within(footer).getByText(DEFAULT_FOOTER.helpline)).toBeInTheDocument();
    expect(within(footer).getByText(/Koott Care Pvt\. Ltd\., Mini Bypass Road, Puthiyara, Kozhikode, Kerala 673004/)).toBeInTheDocument();
    expect(within(footer).queryByText('HIPAA')).not.toBeInTheDocument();
  });

  test('renders on the server with no JSON-LD and no other phone number', () => {
    const html = renderToStaticMarkup(<SiteFooter />);
    expect(html).not.toContain('application/ld+json');
    expect(html).not.toMatch(/<h1|<p[ >]/);
    const phones = html.replace(/<path[^>]*>/g, '').match(/\b\d{5} ?\d{5}\b/g) || [];
    expect(new Set(phones)).toEqual(new Set(['86060 40400']));
  });
});

// Story 3.15: `overlap` lets the footer reach up under a page's last block
// (Home's closing card); without it the footer draws exactly as before.
describe('SiteFooter overlap', () => {
  test('none by default: no class, no style', () => {
    const html = renderToStaticMarkup(<SiteFooter />);
    expect(html).not.toContain('--k-footer-overlap');
    expect(renderToStaticMarkup(<SiteFooter overlap={0} />)).toBe(html);
  });

  test('a number sets the overlap', () => {
    render(<SiteFooter overlap={120} />);
    const footer = screen.getByRole('contentinfo');
    expect(footer.getAttribute('style')).toContain('--k-footer-overlap: 120px');
  });
});
