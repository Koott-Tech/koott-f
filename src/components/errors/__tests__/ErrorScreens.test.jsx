/** @jest-environment jsdom */
/**
 * The error screens (story 13.3, requirement 7): copy, actions, Try again re-runs the
 * segment (retry, or reset where only that is given) without a reload, and each screen
 * reports the error exactly once.
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { renderToStaticMarkup } from 'react-dom/server';
import { captureException } from '@/lib/observability';
import PublicError from '@/app/error';
import ProfileError from '@/app/profile/error';
import DashboardError from '@/app/dashboard/error';
import AdminError from '@/app/admin/error';
import SuperadminError from '@/app/superadmin/error';
import FinanceError from '@/app/finance/error';
import HrError from '@/app/hr/error';
import MarketingError from '@/app/marketing/error';
import OperationsError from '@/app/operations/error';
import PsychologistError from '@/app/psychologist/error';
import StaffError from '@/app/staff/error';
import StaffLoginError from '@/app/staff-login/error';
import TasksError from '@/app/tasks/error';
import GlobalError from '@/app/global-error';

jest.mock('../../../lib/observability', () => ({ captureException: jest.fn() }));
// The public and account screens wear the site frame (story 2.1), whose header
// and BackBar use the router.
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), prefetch: jest.fn() }),
  usePathname: () => '/faq',
  useSearchParams: () => new URLSearchParams(),
}));

const SITE = "We couldn't load this. Try again, or chat with us.";
const STAFF = "We couldn't load this. Try again.";

beforeEach(() => captureException.mockClear());

const siteScreens = [
  ['public (app/error.js)', PublicError],
  ['account /profile', ProfileError],
  ['account /dashboard', DashboardError],
];
const staffScreens = [
  ['/admin', AdminError], ['/superadmin', SuperadminError], ['/finance', FinanceError], ['/hr', HrError],
  ['/marketing', MarketingError], ['/operations', OperationsError], ['/psychologist', PsychologistError],
  ['/staff', StaffError], ['/staff-login', StaffLoginError], ['/tasks', TasksError],
];

describe.each(siteScreens)('%s', (_name, Screen) => {
  test('shows the Error state with Try again and Chat with us', () => {
    const error = new Error('boom');
    render(<Screen error={error} retry={jest.fn()} reset={jest.fn()} />);
    expect(screen.getByRole('alert')).toHaveTextContent(SITE);
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    // The screen's own link: the frame around app/error.js and profile/error.js
    // (story 2.1) has a footer "Chat with us" too.
    const chat = within(screen.queryByRole('main') ?? document.body).getByRole('link', { name: 'Chat with us' });
    expect(chat.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/918606040400\?text=/); // lib/contact
    expect(captureException).toHaveBeenCalledTimes(1);
    expect(captureException).toHaveBeenCalledWith(error);
  });

  test('Try again calls retry (re-fetch and re-render), not reset, and does not reload', () => {
    const retry = jest.fn();
    const reset = jest.fn();
    render(<Screen error={new Error('boom')} retry={retry} reset={reset} />);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(reset).not.toHaveBeenCalled();
  });

  test('Try again calls reset where only reset is given', () => {
    const reset = jest.fn();
    render(<Screen error={new Error('boom')} reset={reset} />);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(reset).toHaveBeenCalledTimes(1);
  });

  test('a re-render with the same error does not report it again', () => {
    const error = new Error('boom');
    const { rerender } = render(<Screen error={error} reset={jest.fn()} />);
    rerender(<Screen error={error} reset={jest.fn()} />);
    expect(captureException).toHaveBeenCalledTimes(1);
  });
});

describe.each(staffScreens)('staff %s', (_name, Screen) => {
  test('shows the staff sentence and Try again only (no Chat with us)', () => {
    const error = new Error('boom');
    const retry = jest.fn();
    render(<Screen error={error} retry={retry} />);
    expect(screen.getByRole('alert')).toHaveTextContent(STAFF);
    expect(screen.queryByRole('link', { name: /chat with us/i })).toBeNull();
    expect(screen.queryByText(/chat with us/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(captureException).toHaveBeenCalledTimes(1);
    expect(captureException).toHaveBeenCalledWith(error);
  });

  test('Try again calls reset where only reset is given', () => {
    const reset = jest.fn();
    render(<Screen error={new Error('boom')} reset={reset} />);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(reset).toHaveBeenCalledTimes(1);
  });
});

describe('global-error.js', () => {
  test('renders its own html and body with the public screen', () => {
    const html = renderToStaticMarkup(<GlobalError error={new Error('x')} reset={() => {}} />);
    expect(html.startsWith('<html lang="en">')).toBe(true);
    expect(html).toContain('<body');
    expect(html).toContain(SITE.replace("'", '&#x27;'));
    expect(html).toContain('Chat with us');
    expect(html).toContain('Try again');
  });

  test('reports once and Try again re-runs without a reload', () => {
    const error = new Error('root layout threw');
    const retry = jest.fn();
    // Rendered into a container: the html/body wrapper becomes nested markup in jsdom,
    // which is fine for checking behaviour.
    jest.spyOn(console, 'error').mockImplementation(() => {});
    render(<GlobalError error={error} retry={retry} />);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(captureException).toHaveBeenCalledTimes(1);
    expect(captureException).toHaveBeenCalledWith(error);
    console.error.mockRestore();
  });
});
