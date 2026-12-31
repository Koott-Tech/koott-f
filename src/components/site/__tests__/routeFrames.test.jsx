/** @jest-environment jsdom */
/**
 * Story 2.1, requirements 8, 9 and 11–14: each public and client route sets its
 * own frame through PageShell in its page or segment layout (no path list).
 * These read the element each layout returns, without rendering it.
 */
import fs from 'node:fs';
import path from 'node:path';
import { PageShell } from '../PageShell';
import { ClientPageShell } from '../PageShell/ClientPageShell';
import AccountFrame from '@/app/profile/AccountFrame';
import ProfilePage from '@/app/profile/page';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), prefetch: jest.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));

const layout = (segment) => require(path.join(process.cwd(), 'src/app', segment, 'layout.js')).default;
const frameOf = (Layout) => {
  const el = Layout({ children: 'content' });
  return { type: el.type, props: el.props };
};

// PageShell's defaults: frame none (no padding), solid header at every width,
// footer and WhatsApp on.
const PUBLIC = [
  'about-us', 'blog', 'post', 'jobs', 'event-list', 'event-details',
  'counselling', 'assessments', 'better-parenting', '[conditionSlug]',
  'online-child-psychologist', 'members-area', 'ads', 'kit', 'conditions',
];

// Story 6.1: the legal pages (and FAQ, Contact as they land) wear a column frame;
// story 8.2: Pricing the marketing column.
const FRAMED = [
  ['privacy-policy', 'reading'], ['refundpolicy', 'reading'], ['terms-and-conditions', 'reading'],
  ['agreement', 'reading'], ['faq', 'reading'], ['get-in-touch', 'marketing'], ['plans-pricing', 'marketing'],
];

describe('public routes (requirement 8)', () => {
  test.each(PUBLIC)('/%s wears the default frame: solid header, footer, WhatsApp', (segment) => {
    const { type, props } = frameOf(layout(segment));
    expect(type).toBe(PageShell);
    if (segment === 'ads') {
      // The held page's content sits in the box-less held-type wrapper (story 14.1); the frame does not.
      expect(props.children.props.className).toBe('k-held-page');
      expect(props.children.props.children).toBe('content');
    } else {
      expect(props.children).toBe('content');
    }
    for (const p of ['frame', 'header', 'phoneHeader', 'footer', 'whatsapp', 'legacyPadding', 'backBar']) {
      expect(props[p]).toBeUndefined();
    }
  });

  test.each(FRAMED)('/%s wears the %s frame, with the solid header, footer and WhatsApp (story 6.1)', (segment, frame) => {
    const { type, props } = frameOf(layout(segment));
    expect(type).toBe(PageShell);
    expect(props.children).toBe('content');
    expect(props.frame).toBe(frame);
    for (const p of ['header', 'phoneHeader', 'footer', 'whatsapp', 'legacyPadding', 'backBar']) {
      expect(props[p]).toBeUndefined();
    }
  });

  test('not-found and the public error screen wear it themselves', () => {
    const read = (file) => fs.readFileSync(path.join(process.cwd(), 'src/app', file), 'utf8');
    // The same frame, its footer read in the browser: a read on the server would redraw every page.
    expect(read('not-found.jsx')).toMatch(/<PageFrame footerSlot=\{<PublishedFooter \/>\}>/);
    expect(read('not-found.jsx')).not.toMatch(/PageShell"|SiteFooter\/SiteFooter"/);
    // error.js is a client component: the same frame, with today's footer (story 2.2).
    expect(read('error.js')).toMatch(/<ClientPageShell>/);
  });
});

describe('Home and /lp draw their own top bar (requirements 9, 13)', () => {
  test('Home: no site header, the footer and WhatsApp', () => {
    const source = fs.readFileSync(path.join(process.cwd(), 'src/app/page.js'), 'utf8');
    // Story 3.15: the footer reaches up under Home's closing card.
    expect(source).toMatch(/<PageShell header="none" footerOverlap=\{HOME_FOOTER_OVERLAP\}>\s*<Home /);
  });

  test('/lp: no site header, the footer and WhatsApp', () => {
    const { type, props } = frameOf(layout('lp'));
    expect(type).toBe(PageShell);
    expect(props).toMatchObject({ header: 'none' });
    expect(props.footer).toBeUndefined();
    expect(props.whatsapp).toBeUndefined();
  });

  test.each([['features/home/Home.jsx'], ['features/landing/Landing.jsx']])('%s opens SiteMenu, not Menu2', (file) => {
    const source = fs.readFileSync(path.join(process.cwd(), 'src/components', file), 'utf8');
    expect(source).toMatch(/<SiteMenu isOpen=\{menuOpen\} onOpenChange=\{setMenuOpen\}/);
    expect(source).not.toMatch(/Menu2/);
  });

  test('/lp: the burger is a button, and Log In no longer links to /profile', () => {
    const source = fs.readFileSync(path.join(process.cwd(), 'src/components/features/landing/Landing.jsx'), 'utf8');
    expect(source).toMatch(/<button type="button" className=\{css\.burger\} data-lp-burger="" aria-label="Menu" onClick=/);
    expect(source).toMatch(/<button type="button" className=\{css\.login\} onClick=\{logIn\}>Log In<\/button>/);
    expect(source).not.toMatch(/href="\/profile" className=\{css\.login\}/);
  });
});

describe('the therapist listing (story 4.1)', () => {
  test('/book-malayali-psychologists: the marketing column, no site header (it draws Home\'s bar), footer, WhatsApp', () => {
    const { type, props } = frameOf(layout('book-malayali-psychologists'));
    expect(type).toBe(PageShell);
    expect(props).toMatchObject({ frame: 'marketing', header: 'none' });
    for (const p of ['footer', 'whatsapp', 'phoneHeader']) expect(props[p]).toBeUndefined();
  });
});

describe('client and app screens (requirements 11, 12, 14)', () => {
  test('/service-page: header from 768, footer, no WhatsApp', () => {
    expect(frameOf(layout('service-page')).props).toMatchObject({ phoneHeader: false, whatsapp: false });
    expect(frameOf(layout('service-page')).props.footer).toBeUndefined();
  });

  test('/book: header from 768, no footer, no WhatsApp', () => {
    expect(frameOf(layout('book')).props).toMatchObject({ phoneHeader: false, footer: false, whatsapp: false });
  });

  test.each(['payment', 'auth'])('/%s: solid header at every width, WhatsApp, no footer', (segment) => {
    const { type, props } = frameOf(layout(segment));
    expect(type).toBe(PageShell);
    expect(props).toMatchObject({ footer: false });
    expect(props.phoneHeader).toBeUndefined();
    expect(props.whatsapp).toBeUndefined();
  });

  test('AccountFrame: header from 768, no footer, WhatsApp, ProfileShell inside <main>', () => {
    const el = AccountFrame({ wide: true, children: 'content' });
    expect(el.type).toBe(ClientPageShell);
    expect(el.props).toMatchObject({ phoneHeader: false, footer: false, backBar: null });
    expect(el.props.whatsapp).toBeUndefined();
    expect(el.props.children.props).toMatchObject({ wide: true, children: 'content' });
  });

  test('/profile wears the wide AccountFrame from its own page', () => {
    const el = ProfilePage();
    expect(el.type).toBe(AccountFrame);
    expect(el.props.wide).toBe(true);
  });

  test.each([
    ['profile/sessions', { wide: true }],
    ['profile/payments', {}],
    ['profile/refunds', {}],
    ['profile/contact', {}],
    ['profile/help', { wide: true }],
    ['profile/profile', { wide: true }],
    ['profile/reports', { wide: true }],
  ])('/%s: its own phone bar (no BackBar)', (segment, extra) => {
    const { type, props } = frameOf(layout(segment));
    expect(type).toBe(AccountFrame);
    expect(props.backBar).toBeUndefined();
    expect(Boolean(props.wide)).toBe(Boolean(extra.wide));
  });

  test.each([
    ['profile/packages', 'Packages'],
    ['profile/receipts', 'Receipts'],
  ])('/%s: a BackBar titled "%s", back to /profile', (segment, title) => {
    const { type, props } = frameOf(layout(segment));
    expect(type).toBe(AccountFrame);
    expect(props.backBar).toEqual({ title, backHref: '/profile' });
  });

  test('the /profile layout itself draws no frame (each screen wears its own)', () => {
    expect(layout('profile')({ children: 'content' })).toBe('content');
  });
});
