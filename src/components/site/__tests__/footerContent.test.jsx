/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import fs from 'node:fs';
import path from 'node:path';
import { render, screen, within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DEFAULT_FOOTER } from '@/data/footerConfig';
import { EXPERT_ROLES } from '@/data/experts';
import { APPROACHES } from '@/data/approaches';
import { CANCELLATION_RULE } from '@/lib/policy';
import { DEFAULT_CONTENT, footerContent, footerHref, footerLabel } from '../SiteFooter/footerContent';
import { isLiveHref } from '../sitePages';
import { SiteFooterView } from '../SiteFooter/SiteFooterView';

// Story 2.2, requirements 2–4 (and D1.3, the 18 Dec footer): each "Pages → Footer"
// editor section shows in its place; nothing stored (or the seed) draws today's
// footer byte for byte; only Koott pages and https: addresses are linked, and
// only pages that are live (components/site/sitePages).

/** Today's footer with nothing stored, as `renderToStaticMarkup(<SiteFooterView />)` draws it
    (2.1's content in the Figma footer, 17 Dec; was __fixtures__/siteFooter-2.1.html). */
const FOOTER_DEFAULT = fs.readFileSync(path.join(__dirname, '__fixtures__/siteFooter-default.html'), 'utf8').trimEnd();
const markup = (content) => renderToStaticMarkup(<SiteFooterView content={content} />);

/** A stored footer where every section differs from DEFAULT_FOOTER. */
const EDITED = {
  brand: { company: 'Koott Test Pvt. Ltd.', address: ['1 Test Street', 'Kochi 682001'], email: 'x@example.com', phone: '+910000000001', whatsapp: 'https://wa.me/910000000001' },
  columns: [
    { heading: 'Our experts', links: [{ label: 'Find a counsellor', href: '/book-malayali-psychologists?x=1' }, { label: 'EXPERTS', href: '/counselling' }] },
    { heading: 'CONDITIONS', links: [{ label: 'Stress', href: '/stress-counselling' }] },
  ],
  lowerColumns: [
    { heading: 'About', links: [
      { label: 'Our story', href: '/about-us' },
      { label: 'Write to us', href: '/get-in-touch' },
      { label: 'Questions', href: '/faq' },
      { label: 'Careers at Koott', href: '/jobs' },
    ] },
    { heading: 'Terms', links: [{ label: 'Terms of use', href: '/terms-and-conditions' }, { label: 'Our partner', href: 'https://partner.example/' }] },
    { heading: 'Third', links: [{ label: 'Never shown', href: '/never' }] },
  ],
  join: { label: 'Work with us', href: '/jobs?from=join' },
  socials: [
    { icon: 'linkedin', label: 'Koott on LinkedIn', href: 'https://www.linkedin.com/company/koott-test/' },
    { icon: 'instagram', label: 'Instagram', href: 'https://www.instagram.com/koott.test/' },
  ],
  copyright: '© Koott Care 2027',
  sitemap: { label: 'Site map', href: '/sitemap.xml' },
  crisis: 'In danger now? Call 112.',
  helpline: 'Tele-MANAS: 14416.',
};

const linksUnder = (heading) => {
  const col = screen.getByRole('heading', { level: 2, name: heading }).parentElement;
  return within(col).queryAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')]);
};

describe('nothing stored, or the seed: 2.1\'s footer exactly (requirement 3)', () => {
  test.each([
    ['the view with no content', undefined],
    ['nothing stored (null)', null],
    ['an empty object', {}],
    ['not an object', 'oops'],
    ['a list', [1, 2]],
    ['DEFAULT_FOOTER as stored by seedFooterConfig.js (JSON)', JSON.parse(JSON.stringify(DEFAULT_FOOTER))],
    ['every section empty or null', { columns: [], lowerColumns: [], socials: [], join: null, sitemap: null, brand: null, copyright: null }],
  ])('%s', (_, stored) => {
    const content = stored === undefined ? undefined : footerContent(stored);
    expect(markup(content)).toBe(FOOTER_DEFAULT);
  });

  test('footerContent(null) is the default content', () => {
    expect(footerContent(null)).toBe(DEFAULT_CONTENT);
  });
});

describe('each editor section has its place (requirement 2; the Figma footer since 17 Dec)', () => {
  beforeEach(() => render(<SiteFooterView content={footerContent(EDITED)} />));

  test('top-row columns: one section each, heading as title, links in order; About Koott and Links end the first column', () => {
    // Two link sections + About Koott + Links: the first column takes About Koott and Links, the second the two.
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['About Koott', 'Links', 'Our experts', 'Conditions']);
    expect(linksUnder('Our experts')).toEqual([
      ['Find a counsellor', '/book-malayali-psychologists?x=1'],
      ['Experts', '/counselling'],
    ]);
    expect(linksUnder('Conditions')).toEqual([['Stress', '/stress-counselling']]);
  });

  test('second row, first column: its links and Join us, then contact and FAQ, under About Koott; the sitemap after Legal', () => {
    expect(linksUnder('About Koott')).toEqual([
      ['Our story', '/about-us'], ['Careers at Koott', '/jobs'], ['Work with us', '/jobs?from=join'],
      ['Write to us', '/get-in-touch'], ['Questions', '/faq'],
    ]);
  });

  test('second row, second column: the Links list, then the sitemap; a third column shows nowhere; its heading neither', () => {
    expect(linksUnder('Links')).toEqual([['Terms of use', '/terms-and-conditions'], ['Our partner', 'https://partner.example/'], ['Site map', '/sitemap.xml']]);
    expect(screen.queryByText('Never shown')).toBeNull();
    for (const h of ['About', 'Terms', 'Third']) expect(screen.queryByText(h)).toBeNull();
    // No bottom-row policy was stored: today's three stay in the bottom row.
    // D11.16: they have no pages of their own, so they are drawn disabled (no link).
    const list = screen.getByRole('list', { name: 'Policies' });
    expect(within(list).queryAllByRole('link')).toEqual([]);
    const policies = [...list.querySelectorAll('[aria-disabled="true"]')].map((a) => a.textContent);
    expect(policies).toEqual(['Clinical Report Release Policy', 'Minor Reporting Policy', 'Information & Security Policy']);
  });

  test('socials in order; copyright, notices, company and address in their places', () => {
    const footer = screen.getByRole('contentinfo');
    const socials = within(footer).getAllByRole('link').filter((a) => a.getAttribute('target') === '_blank' && !a.getAttribute('aria-label')?.startsWith('WhatsApp'));
    expect(socials.map((a) => [a.getAttribute('aria-label'), a.getAttribute('href'), a.getAttribute('target'), a.getAttribute('rel')])).toEqual([
      ['Koott on LinkedIn', 'https://www.linkedin.com/company/koott-test/', '_blank', 'noopener noreferrer'],
      ['Instagram', 'https://www.instagram.com/koott.test/', '_blank', 'noopener noreferrer'],
    ]);
    expect(footer.querySelector('[class*="copyright"]').textContent).toBe('© Koott Care 2027');
    const notices = [...footer.querySelectorAll('[class*="crisis"], [class*="helpline"]')].map((n) => n.textContent);
    expect(notices).toEqual(['In danger now? Call 112.', 'Tele-MANAS: 14416.']);
    expect(within(footer).getByText('Koott Test Pvt. Ltd., 1 Test Street, Kochi 682001')).toBeInTheDocument();
  });

  test('email and WhatsApp come from lib/contact; no promise, pills, 24-hour rule or marks; brand email/phone/WhatsApp not shown', () => {
    expect(screen.getByRole('link', { name: 'care@koott.in' })).toHaveAttribute('href', 'mailto:care@koott.in');
    expect(screen.getByRole('link', { name: 'WhatsApp +91 86060 40400' }).getAttribute('href')).toMatch(/^https:\/\/wa\.me\/918606040400/);
    expect(screen.queryByText('Private online counselling in Malayalam.')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Chat with us' })).toBeNull();
    expect(screen.queryByText(CANCELLATION_RULE)).toBeNull();
    expect(screen.queryByText('HIPAA')).toBeNull();
    const html = document.body.innerHTML;
    for (const s of ['x@example.com', '910000000001']) expect(html).not.toContain(s);
  });

  test('a Koott page is a next/link, the sitemap and https: links plain; https column links get rel noopener noreferrer', () => {
    const partner = screen.getByRole('link', { name: 'Our partner' });
    expect(partner).toHaveAttribute('rel', 'noopener noreferrer');
    expect(partner).not.toHaveAttribute('target');
    expect(screen.getByRole('link', { name: 'Site map' })).not.toHaveAttribute('rel');
  });
});

describe('labels (requirement 2)', () => {
  test.each([
    ['ABOUT US', 'About Us'], ['EXPERTS', 'Experts'], ['experts', 'Experts'], ['TERMS & CONDITIONS', 'Terms & Conditions'],
    ["HELP – FAQ'S", "Help – FAQ's"], ['JOIN US', 'Join us'], ['SITEMAP', 'Sitemap'], ['CONSULTANT PSYCHOLOGIST', 'Consultant Psychologist'],
    ['CLINICAL REPORT RELEASE POLICY', 'Clinical Report Release Policy'], ['BLOGS', 'Blogs'],
    ['OUR NEW PAGE', 'OUR NEW PAGE'], ['  Typed by staff ', 'Typed by staff'],
  ])('%s → %s', (stored, shown) => {
    expect(footerLabel(stored)).toBe(shown);
  });

  test('every DEFAULT_FOOTER label and heading shows as written, in any case', () => {
    const live = [
      ...DEFAULT_FOOTER.columns.flatMap((c) => [c.heading, ...c.links.map((l) => l.label)]),
      ...DEFAULT_FOOTER.lowerColumns.flatMap((c) => c.links.map((l) => l.label)),
      DEFAULT_FOOTER.join.label, DEFAULT_FOOTER.sitemap.label,
    ];
    for (const l of live) {
      expect(footerLabel(l)).toBe(l);
      expect(footerLabel(l.toUpperCase())).toBe(l);
    }
  });

  test('labels are text only: markup from the CMS is shown as text', () => {
    const content = footerContent({ ...EDITED, copyright: '<img src=x onerror=alert(1)>', join: { label: '<b>Join</b>', href: '/jobs?join' } });
    const html = markup(content);
    expect(html).not.toMatch(/<img src=x|<b>Join/);
    expect(html).toContain('&lt;b&gt;Join&lt;/b&gt;');
  });
});

describe('stored links are only Koott pages or https (requirement 4)', () => {
  test.each([
    ['javascript:alert(1)'], ['JavaScript:alert(1)'], ['//evil.example'], ['/\\evil.example'], ['http://example.com'],
    ['/faq\tx'], ['/\t/evil.example'], ['/faq\n'], ['java\nscript:alert(1)'], [''], ['   '], [null], [42],
    ['https://user:pw@evil.example/'], ['data:text/html,hi'], ['mailto:a@b.c'],
  ])('%p is refused', (href) => {
    expect(footerHref(href)).toBeNull();
  });

  test.each([
    ['/faq', { href: '/faq', kind: 'page' }],
    ['/book-malayali-psychologists?x=1#a', { href: '/book-malayali-psychologists?x=1#a', kind: 'page' }],
    ['/sitemap.xml', { href: '/sitemap.xml', kind: 'plain' }],
    ['https://www.instagram.com/koott.in/', { href: 'https://www.instagram.com/koott.in/', kind: 'external' }],
  ])('%p is linked', (href, out) => {
    expect(footerHref(href)).toEqual(out);
  });

  test('unsafe links are left out and the rest of the section shows; a section with no link left keeps today\'s', () => {
    const content = footerContent({
      columns: [
        { heading: 'Experts', links: [{ label: 'Bad', href: 'javascript:alert(1)' }, { label: 'Good', href: '/good' }] },
        { heading: 'Gone', links: [{ label: 'Bad', href: '//evil.example' }] },
      ],
      lowerColumns: [
        { heading: 'x', links: [{ label: 'Bad', href: '/\\evil.example' }, { label: 'Fine', href: '/about-us' }, { label: '', href: '/blog' }] },
        { heading: 'y', links: [{ label: 'Bad', href: 'http://example.com' }, { label: 'Bad', href: '/a\tb' }, { label: 'Bad', href: '' }] },
      ],
      join: { label: 'Join', href: 'javascript:void(0)' },
      sitemap: { label: 'Map', href: '//evil.example/sitemap.xml' },
      socials: [{ icon: 'tiktok', label: 'TikTok', href: 'https://tiktok.com/@koott' }, { icon: 'youtube', label: 'YT', href: 'http://youtube.com/x' }],
    });
    expect(content.findHelp).toEqual([{ title: 'Experts', links: [{ label: 'Good', href: '/good', kind: 'page' }] }]);
    expect(content.koott).toEqual([{ label: 'Fine', href: '/about-us', kind: 'page' }]); // the unsafe Join us is left out
    expect(content.support).toEqual([DEFAULT_CONTENT.support.at(-1)]);
    expect(content.legal).toBe(DEFAULT_CONTENT.legal);
    expect(content.policies).toBe(DEFAULT_CONTENT.policies);
    expect(content.socials).toBe(DEFAULT_CONTENT.socials);
    const html = markup(content);
    expect(html).not.toMatch(/javascript:|evil\.example|http:\/\/example|tiktok/i);
  });
});

describe('the mock backend\'s footer fixtures (requirement 6)', () => {
  // e2e/support/mock/fixtures/site.mjs: the seed copy, and the edited footer the frame journey shows.
  const fixtures = require('../../../../e2e/support/mock/fixtures/site.mjs');

  test('the fixture\'s seeded footer is DEFAULT_FOOTER as stored, and draws 2.1\'s footer', () => {
    expect(fixtures.SEEDED_FOOTER).toEqual(JSON.parse(JSON.stringify(DEFAULT_FOOTER)));
    expect(markup(footerContent(fixtures.SEEDED_FOOTER))).toBe(FOOTER_DEFAULT);
  });

  test('switch off: nothing stored; on: the edited footer', () => {
    expect(fixtures.siteConfig('site_footer')).toEqual({ key: 'site_footer', data: null });
    expect(fixtures.siteConfig('site_footer', { switches: { editedFooter: false } }).data).toBeNull();
    expect(fixtures.siteConfig('site_footer', { switches: { editedFooter: true } }).data).toBe(fixtures.EDITED_FOOTER);
    expect(fixtures.siteConfig('site_home', { switches: { editedFooter: true } }).data).toBeNull();
  });

  test('the edited footer shows each edit in its place and leaves out the unsafe link', () => {
    const e = fixtures.FOOTER_EDITS;
    const c = footerContent(fixtures.EDITED_FOOTER);
    const has = (list, l) => list.some((x) => x.label === l.label && x.href === l.href);
    expect(has(c.findHelp.find((g) => g.title === 'Services').links, e.experts)).toBe(true);
    expect(c.findHelp.flatMap((g) => g.links).some((l) => l.label === e.unsafe.label)).toBe(false);
    expect(has(c.koott, e.koott)).toBe(true);
    expect(c.koott.at(-1)).toMatchObject(e.join);
    expect(c.support).toEqual([{ ...e.support, kind: 'page' }, { label: 'FAQ\u2019s', href: '/faq', kind: 'page' }, { ...e.sitemap, kind: 'plain' }]);
    expect(has(c.legal, e.legal)).toBe(true);
    expect(c.socials.find((s) => s.icon === 'youtube')).toEqual(e.social);
    expect(c).toMatchObject({ copyright: e.copyright, crisis: e.crisis, helpline: e.helpline, company: e.company, address: e.address });
  });
});

describe('live pages only, and the Locations tags (D1.3)', () => {
  test('today\'s footer: the SEO doc\'s sections with live links; sections with none are left out', () => {
    expect(DEFAULT_CONTENT.findHelp.map((g) => g.title)).toEqual(['Experts', 'Services', 'Locations', 'Treatment Approaches', 'Conditions', 'Resources']);
    // D6.4a: the eight Experts role pages are live.
    expect(DEFAULT_CONTENT.findHelp[0].links.map((l) => l.href)).toEqual(EXPERT_ROLES.map((r) => `/experts/${r.slug}`));
    // …and the Locations hub ("View all locations").
    expect(DEFAULT_CONTENT.findHelp.find((g) => g.title === 'Locations').links.map((l) => l.href)).toContain('/locations');
    // D6.4b: the six service pages, with Couple Therapy and Assessments, are live.
    expect(DEFAULT_CONTENT.findHelp.find((g) => g.title === 'Services').links.map((l) => l.href)).toEqual([
      '/services/individual-therapy', '/online-couples-therapy', '/services/psychiatry-care', '/services/child-and-teen-care',
      '/services/sexual-care', '/services/parenting-support', '/services/elderly-care', '/assessments',
    ]);
    // …and the five treatment-approach pages.
    expect(DEFAULT_CONTENT.findHelp.find((g) => g.title === 'Treatment Approaches').links.map((l) => l.href))
      .toEqual(APPROACHES.map((a) => `/treatment-approaches/${a.slug}`));
    const all = [
      ...DEFAULT_CONTENT.findHelp.flatMap((g) => g.links), ...DEFAULT_CONTENT.koott, ...DEFAULT_CONTENT.support,
      ...DEFAULT_CONTENT.legal, ...DEFAULT_CONTENT.policies,
    ];
    // D11.16: every link opens a live page; the ones with no page are disabled, with no href and a tag.
    for (const l of all.filter((x) => x.kind !== 'disabled')) expect(isLiveHref(l.href)).toBe(true);
    expect(all.filter((x) => x.kind === 'disabled')).toEqual([
      { label: 'Calicut', kind: 'disabled', tag: 'Live' }, { label: 'Kochi', kind: 'disabled', tag: 'Soon' },
      { label: 'Free Assessments', kind: 'disabled', tag: 'Soon' },
      { label: 'Clinical Report Release Policy', kind: 'disabled', tag: 'Soon' },
      { label: 'Minor Reporting Policy', kind: 'disabled', tag: 'Soon' },
      { label: 'Information & Security Policy', kind: 'disabled', tag: 'Soon' },
    ]);
    // D6.4b: the Resources pages and the HTML sitemap are live too.
    for (const href of ['/content-library', '/videos', '/support-kit', '/site-map']) {
      expect(all.some((l) => l.href === href)).toBe(true);
    }
  });

  test('stored links to live pages are kept (every page is live since D6.4b); a section left empty is not drawn', () => {
    const c = footerContent({
      columns: [
        { heading: 'Resources', links: [{ label: 'Videos', href: '/videos' }, { label: 'Articles', href: '/blog' }] },
        { heading: 'Services', links: [{ label: 'Bad', href: 'javascript:alert(1)' }] },
      ],
    });
    expect(c.findHelp).toEqual([{ title: 'Resources', links: [
      { label: 'Videos', href: '/videos', kind: 'page' }, { label: 'Articles', href: '/blog', kind: 'page' },
    ] }]);
  });

  test('D11.16: a stored link with no page is disabled: live false, a page not live, tagged Soon, or one of today\'s no-page labels', () => {
    const c = footerContent({
      columns: [{ heading: 'Resources', links: [
        { label: 'Videos', href: '/videos' },
        { label: 'Podcasts', href: '/podcasts', live: false },
        { label: 'Free Assessments', href: '/assessments', live: true }, // an older seed's address
        { label: 'Self-tests', href: '/free-assessments' },
        { label: 'Workshops', href: '/event-list', tag: 'Soon' },
      ] }],
    });
    expect(c.findHelp[0].links).toEqual([
      { label: 'Videos', href: '/videos', kind: 'page' },
      { label: 'Podcasts', kind: 'disabled', tag: 'Soon' },
      { label: 'Free Assessments', kind: 'disabled', tag: 'Soon' },
      { label: 'Self-tests', kind: 'disabled', tag: 'Soon' },
      { label: 'Workshops', kind: 'disabled', tag: 'Soon' },
    ]);
    render(<SiteFooterView content={c} />);
    expect(screen.getByRole('link', { name: 'Videos' })).toHaveAttribute('href', '/videos');
    for (const label of ['Podcasts', 'Free Assessments', 'Self-tests', 'Workshops']) {
      expect(screen.queryByRole('link', { name: label })).toBeNull();
      const el = screen.getByText(label);
      expect(el).toHaveAttribute('aria-disabled', 'true');
      expect(el).not.toHaveAttribute('href');
      expect(el.nextSibling.className).toMatch(/tagSoon/);
    }
  });

  test('Locations links carry their tag: the stored one, else today\'s (an Offline city is disabled, D11.16)', () => {
    const c = footerContent({
      columns: [{ heading: 'Locations', links: [
        { label: 'Calicut', href: '/best-online-psychologist-in-kozhikode' },
        { label: 'Kochi', href: '/best-psychologist-in-kochi', tag: 'Opening in March' },
      ] }],
    });
    expect(c.findHelp[0].links.map((l) => l.tag)).toEqual(['Live', 'Opening in March']);
    // The online city pages are not the Offline cities' pages: both are disabled.
    expect(c.findHelp[0].links.map((l) => l.kind)).toEqual(['disabled', 'disabled']);
    render(<SiteFooterView content={c} />);
    expect(screen.getByText('Opening in March').className).toMatch(/tag/);
  });

  test('the stored terms column: the three bottom-row policies (any case) go to the bottom row, the rest to Links', () => {
    const c = footerContent({
      lowerColumns: [
        { heading: 'About', links: [{ label: 'About us', href: '/about-us' }] },
        { heading: 'Terms', links: [
          { label: 'TERMS & CONDITIONS', href: '/terms-and-conditions' },
          { label: 'MINOR REPORTING POLICY', href: '/therapy-agreement' },
        ] },
      ],
    });
    expect(c.legal.map((l) => l.label)).toEqual(['Terms & Conditions']);
    expect(c.policies.map((l) => l.label)).toEqual(['Minor Reporting Policy']);
  });

  test('Join us shows unless it is the address of one of About Koott\'s links', () => {
    expect(footerContent({ join: { label: 'Join us', href: '/jobs' } }).koott.map((l) => l.label)).toEqual(['About Us', 'Events', 'Careers']);
    expect(footerContent({ join: { label: 'Join us', href: '/jobs?from=join' } }).koott.at(-1)).toEqual({ label: 'Join us', href: '/jobs?from=join', kind: 'page' });
  });
});
