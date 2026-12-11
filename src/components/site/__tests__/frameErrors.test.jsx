/** @jest-environment jsdom */
/**
 * Story 2.1, requirement 16: with the frame inside each route, the root layout
 * needs no ErrorBoundary of its own. A frame part that throws is caught by the
 * error.js above the layout that drew it (`app/error.js` for a top-level
 * section, `profile/error.js` for an account screen) and reported through
 * `captureException`; if that screen's own frame throws too, `global-error.js`
 * catches it and reports it, as it catches the layout's providers.
 *
 * `NextBoundary` stands in for the boundary Next puts around each segment's
 * children (layout → error boundary → page): an error in a segment's layout
 * goes to the parent segment's error.js.
 */
import { Component, createElement } from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { captureException } from '@/lib/observability';
import PublicError from '@/app/error';
import AccountError from '@/app/profile/error';
import GlobalError from '@/app/global-error';
import AboutUsLayout from '@/app/about-us/layout';
import SessionsLayout from '@/app/profile/sessions/layout';

jest.mock('../../../lib/observability', () => ({ captureException: jest.fn() }));
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), prefetch: jest.fn() }),
  usePathname: () => '/about-us',
  useSearchParams: () => new URLSearchParams(),
}));
// ProfileShell (the sign-in guard) is not the frame; it only passes its children here.
jest.mock('../../../app/profile/ProfileShell', () => ({ __esModule: true, default: ({ children }) => children }));

// The broken frame part: SiteHeader throws while `mockFault.header` is set,
// except inside an error screen whose boundary is told the fault has passed
// (`heal`), as a fault from one failed read would.
const mockFault = { header: false };
jest.mock('../SiteHeader', () => {
  const actual = jest.requireActual('../SiteHeader');
  const { createContext, createElement: h, useContext } = jest.requireActual('react');
  const Healed = createContext(false);
  function MaybeBrokenHeader(props) {
    const healed = useContext(Healed);
    if (mockFault.header && !healed) throw new Error('site header broke');
    return h(actual.SiteHeader, props);
  }
  return { ...actual, SiteHeader: MaybeBrokenHeader, default: MaybeBrokenHeader, Healed };
});
const { Healed } = jest.requireMock('../SiteHeader');

const SITE = "We couldn't load this. Try again, or chat with us.";

/** Next's segment error boundary: renders the segment's error.js with the error. `heal`: the fault has passed by the time it draws. */
class NextBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    const { fallback, heal, children } = this.props;
    if (!this.state.error) return children;
    const screenEl = createElement(fallback, { error: this.state.error, reset: () => this.setState({ error: null }) });
    return createElement(Healed.Provider, { value: Boolean(heal) }, screenEl);
  }
}

beforeEach(() => {
  captureException.mockClear();
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  mockFault.header = false;
  console.error.mockRestore();
});

const reported = () => captureException.mock.calls.map(([e]) => e?.message);

describe('the root layout has no ErrorBoundary (requirement 16)', () => {
  test('layout.js neither imports nor renders it; app/error.js and global-error.js are there', () => {
    const layout = fs.readFileSync(path.join(process.cwd(), 'src/app/layout.js'), 'utf8');
    expect(layout).not.toMatch(/import ErrorBoundary|<\/?ErrorBoundary/);
    // What it wrapped now sits straight under global-error.js: the providers, and the routes.
    expect(layout).toMatch(/<PostHogProvider>\s*<ConditionalProviders>/);
    for (const file of ['error.js', 'global-error.js', 'profile/error.js']) {
      expect(fs.existsSync(path.join(process.cwd(), 'src/app', file))).toBe(true);
    }
  });
});

describe('a frame part that throws is caught and reported', () => {
  test("/about-us: the section layout's header throws → app/error.js, reported once", () => {
    mockFault.header = true;
    render(
      <NextBoundary fallback={GlobalError}>
        <NextBoundary fallback={PublicError} heal>
          <AboutUsLayout><p>About content</p></AboutUsLayout>
        </NextBoundary>
      </NextBoundary>,
    );
    expect(screen.queryByText('About content')).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent(SITE);
    // app/error.js wears the public frame: PageShell's main and the footer.
    expect(document.querySelector('main[data-page-shell]')).not.toBeNull();
    expect(document.querySelector('[data-site-footer]')).not.toBeNull();
    expect(reported()).toEqual(['site header broke']);
  });

  test("/profile/sessions: the account frame's header throws → profile/error.js, reported once", () => {
    mockFault.header = true;
    render(
      <NextBoundary fallback={GlobalError}>
        <NextBoundary fallback={AccountError} heal>
          <SessionsLayout><p>Sessions content</p></SessionsLayout>
        </NextBoundary>
      </NextBoundary>,
    );
    expect(screen.queryByText('Sessions content')).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent(SITE);
    expect(document.querySelector('main[data-page-shell]')).not.toBeNull();
    expect(document.querySelector('[data-site-footer]')).toBeNull(); // account screens: no footer
    expect(reported()).toEqual(['site header broke']);
  });

  test("the error screen's own frame throws too → global-error.js catches and reports it", () => {
    mockFault.header = true;
    render(
      <NextBoundary fallback={GlobalError}>
        <NextBoundary fallback={PublicError}>
          <AboutUsLayout><p>About content</p></AboutUsLayout>
        </NextBoundary>
      </NextBoundary>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(SITE);
    // global-error.js: its own bare <main>, no site frame.
    expect(document.querySelector('main[data-page-shell]')).toBeNull();
    expect(document.querySelector('[data-site-footer]')).toBeNull();
    expect(reported()).toEqual(['site header broke']);
  });

  test("a provider in the root layout throws → global-error.js catches and reports it", () => {
    function BrokenProvider() {
      throw new Error('provider broke');
    }
    render(
      <NextBoundary fallback={GlobalError}>
        <BrokenProvider />
      </NextBoundary>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(SITE);
    expect(reported()).toEqual(['provider broke']);
  });
});
