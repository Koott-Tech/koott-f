/** @jest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import AdminTabBar, { isTabActive } from '@/components/admin/AdminTabBar';
import { MARKETING_MOBILE_TABS } from '@/lib/admin/nav';

const setup = (props = {}) => {
  const onSearch = jest.fn();
  const onMore = jest.fn();
  render(<AdminTabBar pathname="/admin" counts={{}} onSearch={onSearch} onMore={onMore} {...props} />);
  return { onSearch, onMore };
};

describe('isTabActive', () => {
  it('matches Home only on exactly /admin', () => {
    expect(isTabActive('/admin', '/admin')).toBe(true);
    expect(isTabActive('/admin', '/admin/bookings')).toBe(false);
  });
  it('matches an exact tab on its own path only', () => {
    expect(isTabActive('/marketing', '/marketing', true)).toBe(true);
    expect(isTabActive('/marketing', '/marketing/', true)).toBe(true);
    expect(isTabActive('/marketing', '/marketing/blogs', true)).toBe(false);
  });
  it('matches other tabs by prefix', () => {
    expect(isTabActive('/admin/bookings', '/admin/bookings/42')).toBe(true);
    expect(isTabActive('/admin/bookings', '/admin/bookingsx')).toBe(false);
  });
});

describe('AdminTabBar', () => {
  it('marks Home current on /admin', () => {
    setup();
    expect(screen.getByRole('link', { name: /Home/ })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: /Bookings/ })).not.toHaveAttribute('aria-current');
  });

  it('marks Leads current on a lead sub-page, not Home', () => {
    setup({ pathname: '/admin/leads/7' });
    expect(screen.getByRole('link', { name: /Leads/ })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: /Home/ })).not.toHaveAttribute('aria-current');
  });

  it('shows count badges for Bookings and Leads', () => {
    setup({ counts: { sessionsToMark: 3, leadsToCall: 120 } });
    expect(screen.getByLabelText('3 waiting')).toHaveTextContent('3');
    expect(screen.getByLabelText('120 waiting')).toHaveTextContent('99+');
  });

  it('shows no badge for zero counts', () => {
    setup({ counts: { sessionsToMark: 0 } });
    expect(screen.queryByLabelText(/waiting/)).not.toBeInTheDocument();
  });

  it('calls onSearch and onMore', () => {
    const { onSearch, onMore } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(onMore).toHaveBeenCalledTimes(1);
  });

  it('shows the tabs it is given (marketing), Highlights current on /marketing only', () => {
    const { unmount } = render(<AdminTabBar tabs={MARKETING_MOBILE_TABS} pathname="/marketing" onSearch={() => {}} onMore={() => {}} />);
    expect(screen.getByRole('link', { name: 'Highlights' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('link', { name: /Home/ })).not.toBeInTheDocument();
    unmount();
    render(<AdminTabBar tabs={MARKETING_MOBILE_TABS} pathname="/marketing/tasks" onSearch={() => {}} onMore={() => {}} />);
    expect(screen.getByRole('link', { name: 'Tasks' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Highlights' })).not.toHaveAttribute('aria-current');
  });
});
