/** @jest-environment jsdom */
/**
 * Story 9.3 (R9; Q11; PG-14): the psychologist's own menu is pinned as it is.
 * koott-f af9be9c (2026-06-01) took Assessments, Availability and Messages out
 * of it on purpose; OQ-6 (2026-12-09) keeps the four pages linked only from the
 * superadmin menu. 16.1 moved this list into src/lib/admin/nav.js (the layout now
 * renders the staff shell, AdminShell area="psychologist"); this test reads the
 * shell's menus, the laptop sidebar and the phone drawer (More), with the same
 * expectations. The four pages still open by address for a psychologist.
 */
import fs from 'fs';
import path from 'path';
import { fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  usePathname: () => '/psychologist',
  useParams: () => ({}),
}));
jest.mock('../../../contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { first_name: 'Ravi', role: 'psychologist' },
    isAuthenticated: () => true,
    hasRole: (r) => r === 'psychologist',
    isLoading: false,
    isConfirming: false,
    logout: jest.fn(),
  }),
}));
jest.mock('../../../components/tasks/TaskDock', () => function TaskDock() { return null; });
jest.mock('../../../components/safety/SafetyAlertButton', () => function SafetyAlertButton() { return null; });
const mockAdminApi = { getNavCounts: jest.fn(), getInbox: jest.fn(), markInboxSeen: jest.fn(), searchAdmin: jest.fn() };
jest.mock('../../../lib/api/staff', () => ({ get adminApi() { return mockAdminApi; } }));


import PsychologistLayout from '../layout';

const MENU = [
  ['Dashboard', '/psychologist'],
  ['Sessions', '/psychologist/sessions'],
  ['Tasks', '/psychologist/tasks'],
  ['My profile', '/psychologist/profile'],
  ['Training', '/psychologist/training'],
  ['Settings', '/psychologist/settings'],
];
const OFF_MENU = ['availability', 'messages', 'notifications', 'assessments'];

/**
 * The shell's two menus, each as [text, [label, href] links]: the laptop
 * sidebar's, then the phone drawer's (opened with More; the page behind it is
 * hidden from then on, so the sidebar is read first).
 */
async function menus() {
  const read = (nav) => ({
    text: nav.textContent,
    links: within(nav).getAllByRole('link').map((a) => [a.textContent.trim(), a.getAttribute('href')]),
  });
  const sidebar = read(within(screen.getByRole('complementary', { name: 'Side menu' })).getByRole('navigation', { name: 'Admin' }));
  const links = screen.getAllByRole('link').map((a) => a.getAttribute('href') || '');
  fireEvent.click(within(screen.getByRole('navigation', { name: 'Tabs' })).getByRole('button', { name: 'More' }));
  const drawer = read(within(await screen.findByRole('dialog', { name: 'Menu' })).getByRole('navigation', { name: 'Admin' }));
  return { navs: [sidebar, drawer], links };
}

test('the psychologist menu lists Dashboard, Sessions, Tasks, Training, Settings, in that order', async () => {
  render(<PsychologistLayout><p>page</p></PsychologistLayout>);
  const { navs, links } = await menus();
  // The phone drawer and the laptop sidebar draw the same list.
  expect(navs).toHaveLength(2);
  for (const nav of navs) expect(nav.links).toEqual(MENU);
  expect(screen.getAllByText('page')).toHaveLength(1);
  // No Availability, Messages, Notifications or Assessments link anywhere in the shell.
  for (const href of links) expect(OFF_MENU.some((p) => href.startsWith(`/psychologist/${p}`))).toBe(false);
});

test('no Availability, Messages, Notifications or Assessments item (Q11, OQ-6)', async () => {
  render(<PsychologistLayout><p>page</p></PsychologistLayout>);
  for (const nav of (await menus()).navs) {
    for (const label of ['Availability', 'Messages', 'Notifications', 'Assessments']) expect(nav.text).not.toContain(label);
    for (const [, href] of nav.links) expect(OFF_MENU.some((p) => href.startsWith(`/psychologist/${p}`))).toBe(false);
  }
});

test('the four pages still exist at their address under the psychologist layout', () => {
  for (const p of OFF_MENU) {
    const f = path.join(process.cwd(), 'src/app/psychologist', p, 'page.js');
    expect([p, fs.existsSync(f)]).toEqual([p, true]);
  }
});
