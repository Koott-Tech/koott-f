/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DEFAULT_FOOTER } from '@/data/footerConfig';
import { DEFAULT_CONTENT, SiteFooterView as SiteFooter } from '../SiteFooter';
import { footerColumns } from '../SiteFooter/SiteFooterView';

// Story 2.1, requirement 4 (the view since story 2.2; with no content it draws
// today's footer, which the server footer falls back to), drawn since D1.3 as the
// 18 Dec Figma's Home footer (10641:9783) with the SEO doc's links: every link
// whose page is live has its place under its section, in two columns; links to
// pages not built yet are hidden (sitePages); email and WhatsApp come from
// lib/contact; it is a <footer> landmark with no h1 and no JSON-LD.

const norm = (s) => s.toLowerCase().replace(/\s+/g, ' ').trim();
const headingsIn = (el) => within(el).getAllByRole('heading', { level: 2 }).map((h) => h.textContent);

describe('SiteFooter', () => {
  test('a <footer> landmark with the new logo (clover and cream wordmark) linking home', () => {
    render(<SiteFooter />);
    const footer = screen.getByRole('contentinfo');
    const home = within(footer).getByRole('link', { name: 'Koott home' });
    expect(home).toHaveAttribute('href', '/');
    expect([...home.querySelectorAll('img')].map((i) => i.getAttribute('src'))).toEqual(['/design/logo/clover.svg', '/design/logo/wordmark-cream.svg']);
    expect(within(footer).queryByText('Private online counselling in Malayalam.')).not.toBeInTheDocument();
  });

  test("Figma's two columns: the link sections, then About Koott and Links ending the first; none of them h1", () => {
    render(<SiteFooter />);
    const footer = screen.getByRole('contentinfo');
    const cols = footer.querySelectorAll('nav > [class*="col"]');
    expect(cols).toHaveLength(2);
    expect(headingsIn(cols[0])).toEqual(['Experts', 'Services', 'About Koott', 'Links']);
    expect(headingsIn(cols[1])).toEqual(['Locations', 'Treatment Approaches', 'Conditions', 'Resources']); // D6.4b: the approach pages are live
    expect(within(footer).queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
    expect(footer.querySelector('h1')).toBeNull();
  });

  test('every DEFAULT_FOOTER link has its place: live pages as links, the rest disabled (D11.16)', () => {
    render(<SiteFooter />);
    const footer = screen.getByRole('contentinfo');
    const links = within(footer).getAllByRole('link').map((a) => ({ text: norm(a.textContent), name: a.getAttribute('aria-label'), href: a.getAttribute('href') }));
    const all = [
      ...DEFAULT_FOOTER.columns.flatMap((c) => c.links),
      ...DEFAULT_FOOTER.lowerColumns.flatMap((c) => c.links),
      DEFAULT_FOOTER.sitemap,
    ];
    const shown = (l) => links.some((a) => a.href === l.href && a.text === norm(l.label));
    expect(all.filter((l) => l.live !== false && !shown(l))).toEqual([]);
    expect(all.filter((l) => l.live === false && shown(l))).toEqual([]);
    // D11.16: the links with no page yet are drawn as muted text, aria-disabled, no href.
    const off = [...footer.querySelectorAll('[aria-disabled="true"]')].map((e) => norm(e.textContent));
    // The pageless bottom-row policies are left out entirely (19 Dec), so only these show disabled.
    expect(all.filter((l) => l.live === false && !shown(l)).length).toBe(6);
    expect(off).toEqual(['Calicut', 'Kochi', 'Free Assessments'].map(norm));
    for (const e of footer.querySelectorAll('[aria-disabled="true"]')) {
      expect(e.tagName).toBe('SPAN');
      expect(e).not.toHaveAttribute('href');
      expect(e.className).toMatch(/disabled/);
    }
    expect(links).toContainEqual(expect.objectContaining({ text: norm('Sitemap'), href: '/site-map' }));
    for (const s of DEFAULT_FOOTER.socials) {
      expect(links).toContainEqual(expect.objectContaining({ name: s.label, href: s.href }));
    }
  });

  test('the pages the brief maps: Calicut, Kochi, Couple Therapy, the assessments', () => {
    render(<SiteFooter />);
    // D11.16: under Offline, Calicut and Kochi went to the online city pages; no
    // in-person page exists, so both are disabled (no link), each with its tag.
    for (const city of ['Calicut', 'Kochi']) {
      expect(screen.queryByRole('link', { name: city })).toBeNull();
      expect(screen.getByText(city)).toHaveAttribute('aria-disabled', 'true');
    }
    expect(screen.getByRole('link', { name: 'Couple Therapy' })).toHaveAttribute('href', '/online-couples-therapy');
    expect(screen.getByRole('link', { name: 'Psychological Assessments' })).toHaveAttribute('href', '/assessments');
    // /assessments is the paid psychometric page: "Free Assessments" has no page yet.
    expect(screen.queryByRole('link', { name: 'Free Assessments' })).toBeNull();
    expect(screen.getByText('Free Assessments')).toHaveAttribute('aria-disabled', 'true');
    // D11.6 (Figma 10707:12835): Offline (Calicut Live, Kochi Soon), then Online
    // (Worldwide) with India and UAE as words, and the hub (D6.4a) as the chip.
    expect(screen.getByText('Live').className).toMatch(/tag/);
    expect(screen.getByText('Kochi').nextSibling).toHaveTextContent('Soon');
    expect(screen.getByText('Kochi').nextSibling.className).toMatch(/tagSoon/);
    expect(screen.getByText('Worldwide').className).toMatch(/tagWorld/);
    expect(screen.getByText('Offline')).toBeInTheDocument();
    for (const place of ['India', 'UAE']) expect(screen.getByText(place).closest('a')).toBeNull();
    const hub = screen.getByRole('link', { name: 'View all locations' });
    expect(hub).toHaveAttribute('href', '/locations');
    expect(hub.className).toMatch(/more/);
  });

  test('Links ends with the sitemap; "View more" is a chip; the three extra policies sit in the bottom row', () => {
    render(<SiteFooter />);
    const footer = screen.getByRole('contentinfo');
    const col = screen.getByRole('heading', { level: 2, name: 'Links' }).parentElement;
    expect(within(col).getAllByRole('link').map((a) => a.textContent)).toEqual([
      'Therapy Agreement', 'Refund Policy', 'Privacy Policy', 'Terms & Conditions', 'Sitemap',
    ]);
    expect(screen.getByRole('link', { name: 'View more' }).className).toMatch(/more/);
    // 19 Dec: the three have no pages of their own yet, so the bottom row leaves them out.
    expect(screen.queryByRole('list', { name: 'Policies' })).toBeNull();
    expect(footer.querySelector('[class*="base"]').textContent).not.toMatch(/Clinical Report|Minor Reporting|Information & Security/);
  });

  test('"Cookie settings" stands last in Links, drawn as they are, whatever staff left there (story 6.2)', () => {
    const { rerender } = render(<SiteFooter />);
    const link = () => within(screen.getByRole('heading', { level: 2, name: 'Links' }).parentElement).getByRole('button', { name: 'Cookie settings' });
    expect(link().closest('ul').lastElementChild).toContainElement(link());
    expect(link()).toHaveClass(...screen.getByRole('link', { name: 'Privacy Policy' }).classList);
    rerender(<SiteFooter content={{ ...DEFAULT_CONTENT, legal: [], support: [], policies: [] }} />);
    expect(link()).toBeInTheDocument();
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
    expect(footer.querySelector('[class*="copyright"]').textContent).toBe(DEFAULT_FOOTER.copyright);
    // D11.6: Figma ends on the copyright, after the crisis notice; no watermark.
    expect(footer.querySelector('[class*="notice"]').compareDocumentPosition(footer.querySelector('[class*="copyright"]')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(footer.querySelector('img[src*="watermark"]')).toBeNull();
    expect(within(footer).getByText(DEFAULT_FOOTER.crisis)).toBeInTheDocument();
    expect(within(footer).getByText(DEFAULT_FOOTER.helpline)).toBeInTheDocument();
    expect(within(footer).getByText(/Koott Care Pvt\. Ltd\., Mini Bypass Road, Puthiyara, Kozhikode, Kerala 673004/)).toBeInTheDocument();
    expect(within(footer).queryByText('HIPAA')).not.toBeInTheDocument();
  });

  test('"All Rights Reserved." (when the line has it) is drawn in its own grey', () => {
    render(<SiteFooter content={{ ...DEFAULT_CONTENT, copyright: '© Copyright 2026 Koott. All Rights Reserved.' }} />);
    expect(screen.getByText('All Rights Reserved.').className).toMatch(/copyRights/);
  });

  test('renders on the server with no JSON-LD and no other phone number', () => {
    const html = renderToStaticMarkup(<SiteFooter />);
    expect(html).not.toContain('application/ld+json');
    expect(html).not.toMatch(/<h1|<p[ >]/);
    const phones = html.replace(/<path[^>]*>/g, '').match(/\b\d{5} ?\d{5}\b/g) || [];
    expect(new Set(phones)).toEqual(new Set(['86060 40400']));
  });
});

describe('footerColumns', () => {
  const sec = (t) => ({ title: t, links: [] });
  test("Figma's eight: four and four", () => {
    const [a, b] = footerColumns(['Experts', 'Services', 'Locations', 'Treatment', 'Conditions', 'Resources'].map(sec), [sec('About'), sec('Links')]);
    expect(a.map((x) => x.title)).toEqual(['Experts', 'Services', 'About', 'Links']);
    expect(b.map((x) => x.title)).toEqual(['Locations', 'Treatment', 'Conditions', 'Resources']);
  });
  test('fewer sections still share out evenly', () => {
    expect(footerColumns([sec('A')], [sec('About'), sec('Links')]).map((c) => c.length)).toEqual([2, 1]);
    expect(footerColumns([], [sec('About'), sec('Links')]).map((c) => c.length)).toEqual([2, 0]);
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
