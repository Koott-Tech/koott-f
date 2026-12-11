/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import fs from 'node:fs';
import path from 'node:path';
import { render, screen } from '@testing-library/react';
import { LEGACY_GUTTERS, PageShell } from '../PageShell';

// Story 2.1, requirement 7: PageShell's props draw the chosen header, the
// BackBar, the footer and the WhatsApp button; the content sits in a <main>
// with a stable marker; frame="none" keeps ConditionalPadding's padding
// (none: it leaves every route full width).

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => '/faq',
}));
jest.mock('../../../contexts/AuthContext', () => ({ useOptionalAuth: () => null }));
jest.mock('../../../analytics', () => ({ track: jest.fn() }));

const main = () => document.querySelector('[data-page-shell]');

describe('PageShell', () => {
  test('by default: solid header, the content in <main data-page-shell="none">, the footer and WhatsApp', () => {
    render(<PageShell><h1>FAQ</h1></PageShell>);
    expect(screen.getByRole('banner')).toHaveAttribute('data-site-header', 'solid');
    expect(screen.getByRole('main')).toBe(main());
    expect(main()).toHaveAttribute('data-page-shell', 'none');
    expect(main()).toContainElement(screen.getByRole('heading', { level: 1, name: 'FAQ' }));
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Chat with us on WhatsApp' })).toBeInTheDocument();
    expect(document.querySelector('[data-back-bar]')).toBeNull();
  });

  test("frame none by default: no padding, as ConditionalPadding gives every route today", () => {
    // ConditionalPadding's full-width list holds '/', and every path starts with
    // '/', so it has never padded a route. The default keeps that.
    const source = fs.readFileSync(path.join(process.cwd(), 'src/components/ConditionalPadding.jsx'), 'utf8');
    expect(source).toMatch(/fullWidthPages = \[\s*'\/',/);
    expect(source).toMatch(/fullWidthPages\.some\(page => pathname\.startsWith\(page\)\)/);
    render(<PageShell>x</PageShell>);
    expect(main()).not.toHaveAttribute('class');
  });

  test("legacyPadding carries exactly ConditionalPadding's gutters", () => {
    const source = fs.readFileSync(path.join(process.cwd(), 'src/components/ConditionalPadding.jsx'), 'utf8');
    const classes = source.match(/className="(px-4[^"]*)"/)[1];
    expect(LEGACY_GUTTERS).toBe(classes);
    render(<PageShell legacyPadding>x</PageShell>);
    expect(main().className).toBe(classes);
  });

  test.each(['reading', 'app', 'marketing'])('frame %s centres its column under the header', (frame) => {
    render(<PageShell frame={frame}>x</PageShell>);
    expect(main()).toHaveAttribute('data-page-shell', frame);
    expect(main().className).toMatch(new RegExp(`frame.*${frame}.*underHeader`));
  });

  test('transparent header, and none for a page that draws its own', () => {
    const { unmount } = render(<PageShell header="transparent">x</PageShell>);
    expect(screen.getByRole('banner')).toHaveAttribute('data-site-header', 'transparent');
    unmount();
    render(<PageShell header="none">x</PageShell>);
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
  });

  test('footer and WhatsApp off', () => {
    render(<PageShell footer={false} whatsapp={false}>x</PageShell>);
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Chat with us on WhatsApp' })).not.toBeInTheDocument();
  });

  test('a BackBar on phones, the header from 768', () => {
    render(<PageShell backBar={{ title: 'Receipts', backHref: '/profile' }} footer={false}>x</PageShell>);
    const bar = document.querySelector('[data-back-bar]');
    expect(bar).toHaveTextContent('Receipts');
    expect(bar.parentElement.className).toMatch(/backBar/);
    expect(screen.getByRole('banner').className).toMatch(/fromMd/);
  });

  test('phoneHeader={false}: the header from 768 only', () => {
    render(<PageShell phoneHeader={false}>x</PageShell>);
    expect(screen.getByRole('banner').className).toMatch(/fromMd/);
  });

  test('demo (the kit): the parts stay in the flow and the content is a <div>', () => {
    render(<PageShell frame="reading" demo={{ session: { kind: 'client', name: 'Asha Menon' } }}>x</PageShell>);
    expect(screen.queryByRole('main')).not.toBeInTheDocument();
    expect(main().tagName).toBe('DIV');
    expect(screen.getByRole('banner').className).toMatch(/static/);
    expect(screen.getByRole('button', { name: 'Account menu' })).toBeInTheDocument();
  });

  test('refuses an unknown frame or header', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<PageShell frame="wide">x</PageShell>)).toThrow(/frame "wide"/);
    expect(() => render(<PageShell header="dark">x</PageShell>)).toThrow(/header "dark"/);
    console.error.mockRestore();
  });
});
