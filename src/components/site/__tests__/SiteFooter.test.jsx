/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DEFAULT_FOOTER } from '@/data/footerConfig';
import { CANCELLATION_RULE } from '@/lib/policy';
import { SiteFooterView as SiteFooter } from '../SiteFooter';

// Story 2.1, requirement 4 (the view since story 2.2; with no content it draws
// today's footer, which the server footer falls back to): SiteFooter keeps every live footer link (live href,
// live words in sentence case) under the four headings, takes phone and email
// from lib/contact and the 24-hour rule from lib/policy, and is a <footer>
// landmark with no h1 and no JSON-LD.

const norm = (s) => s.toLowerCase().replace(/\s+/g, ' ').trim();

describe('SiteFooter', () => {
  test('a <footer> landmark on surface-brand-dark with the logo and the one-line promise', () => {
    render(<SiteFooter />);
    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByRole('link', { name: 'Koott home' })).toHaveAttribute('href', '/');
    expect(within(footer).getByText('Private online counselling in Malayalam.')).toBeInTheDocument();
  });

  test('four columns headed Find help, Koott, Support and Legal, none of them h1', () => {
    render(<SiteFooter />);
    const footer = screen.getByRole('contentinfo');
    const top = within(footer).getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(top).toEqual(['Find help', 'Koott', 'Support', 'Legal']);
    expect(within(footer).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Experts', 'Conditions', 'Services']);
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

  test('the words are in sentence case', () => {
    render(<SiteFooter />);
    for (const label of ['Clinical psychologists', 'Panic attacks', 'Terms & conditions', "Help – FAQ's", 'Join us', 'Sitemap', 'Adult ADHD']) {
      expect(screen.getByRole('link', { name: label })).toBeInTheDocument();
    }
    expect(screen.queryByText('TERMS & CONDITIONS')).not.toBeInTheDocument();
  });

  test('phone and email from lib/contact; Chat with us on WhatsApp', () => {
    render(<SiteFooter />);
    expect(screen.getByRole('link', { name: '86060 40400' })).toHaveAttribute('href', 'tel:+918606040400');
    expect(screen.getByRole('link', { name: 'care@koott.in' })).toHaveAttribute('href', 'mailto:care@koott.in');
    expect(screen.getByRole('link', { name: 'Chat with us' }).getAttribute('href')).toMatch(/^https:\/\/wa\.me\/918606040400\?text=/);
  });

  test('the base row: copyright, the 24-hour rule, the crisis notice, Tele-MANAS, the company and address, the marks', () => {
    render(<SiteFooter />);
    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByText(DEFAULT_FOOTER.copyright)).toBeInTheDocument();
    expect(within(footer).getByText(CANCELLATION_RULE)).toBeInTheDocument();
    expect(within(footer).getByText(DEFAULT_FOOTER.crisis)).toBeInTheDocument();
    expect(within(footer).getByText(DEFAULT_FOOTER.helpline)).toBeInTheDocument();
    expect(within(footer).getByText(/Koott Care Pvt\. Ltd\., Mini Bypass Road, Puthiyara, Kozhikode, Kerala 673004/)).toBeInTheDocument();
    expect(within(footer).getByText('HIPAA')).toBeInTheDocument();
    expect(within(footer).getByText('Certified')).toBeInTheDocument();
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
