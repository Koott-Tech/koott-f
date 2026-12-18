/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, within } from '@testing-library/react';
import SitePageEditor, { SITE_PAGES } from '../staff/SitePageEditor';

// Story 2.2, requirement 5: the "Pages → Footer" editor previews the new footer
// (SiteFooterView through footerContent, the mapping the site uses); its
// sections, save/publish flow and "Unknown page" path are unchanged.

const mockAnswer = jest.fn();
jest.mock('../../lib/api/staff', () => ({ cmsPagesApi: { answer: (...a) => mockAnswer(...a) } }));
// The other pages' previews pull in the whole public site; the footer page needs none of them.
jest.mock('../KoottHome', () => () => null);
jest.mock('../features/about', () => ({ AboutPage: () => null }));
jest.mock('../features/faq', () => ({ FaqPage: () => null }));
jest.mock('../features/pricing', () => ({ Pricing: () => null }));

const draft = {
  copyright: '© Koott Care 2027',
  join: { label: 'Work with us', href: '/jobs?from=join' },
  sitemap: { label: 'Site map', href: 'javascript:alert(1)' },
};

beforeEach(() => {
  mockAnswer.mockReset();
  mockAnswer.mockResolvedValue({
    ok: true,
    json: async () => ({ data: { draft, published: null, hasDraft: true, draftUpdatedBy: null, publishedAt: null } }),
  });
});

test('the footer preview is the new footer with the edited content, mapped as on the site', async () => {
  render(<SitePageEditor pageId="footer" />);
  // The © is drawn in its own colour (the Figma footer, 17 Dec): match the line's whole text.
  const footer = await screen.findByText((_, el) => el?.className?.includes?.('copyright') && el.textContent === '© Koott Care 2027');
  const preview = footer.closest('[data-site-footer]');
  expect(preview).not.toBeNull();
  const p = within(preview);
  expect(p.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Experts', 'Services', 'About Koott', 'Links', 'Locations', 'Treatment Approaches', 'Conditions', 'Resources']);
  expect(p.getByRole('link', { name: 'Work with us' })).toHaveAttribute('href', '/jobs?from=join');
  // The defaults show today's words (D1.3); the unsafe sitemap link falls back to today's.
  expect(p.getByRole('link', { name: 'About Us' })).toHaveAttribute('href', '/about-us');
  expect(p.getByRole('link', { name: 'Sitemap' })).toHaveAttribute('href', '/site-map'); // the HTML sitemap since D6.4b
  expect(preview.innerHTML).not.toMatch(/javascript:/);
  expect(document.querySelector('.kf, footer.kf')).toBeNull();
  expect(mockAnswer).toHaveBeenCalledWith('/site_footer/content', expect.objectContaining({ cache: 'no-store' }));
});

test('the footer editor\'s sections and fields are unchanged', () => {
  const sections = SITE_PAGES.footer.sections.map((s) => s.label);
  expect(sections).toEqual([
    'Brand block', 'Link columns — top row', 'Link columns — second row', '“Join us” card', 'Social links',
    'Copyright line', 'Sitemap link', 'Crisis notice', 'Helpline line',
  ]);
  expect(SITE_PAGES.footer.sections[0].fields.map((f) => f.k)).toEqual(['company', 'address', 'email', 'phone', 'whatsapp']);
  expect(SITE_PAGES.footer.key).toBe('site_footer');
});

test('an unknown page still says so', () => {
  render(<SitePageEditor pageId="nope" />);
  expect(screen.getByText('Unknown page.')).toBeInTheDocument();
});
