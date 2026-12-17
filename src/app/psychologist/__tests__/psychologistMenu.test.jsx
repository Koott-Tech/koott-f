/** @jest-environment jsdom */
/**
 * Story 9.3 (R9; Q11; PG-14): the psychologist's own menu is pinned as it is.
 * koott-f af9be9c (2026-06-01) took Assessments, Availability and Messages out
 * of it on purpose; OQ-6 (2026-12-09) keeps the four pages linked only from the
 * superadmin menu. 16.1 moves this list into src/lib/admin/nav.js and must keep
 * this test green. The four pages still open by address for a psychologist.
 */
import fs from 'fs';
import path from 'path';
import { render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  usePathname: () => '/psychologist',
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


import PsychologistLayout from '../layout';

const MENU = [
  ['Dashboard', '/psychologist'],
  ['Sessions', '/psychologist/sessions'],
  ['Tasks', '/psychologist/tasks'],
  ['Training', '/psychologist/training'],
  ['Settings', '/psychologist/settings'],
];
const OFF_MENU = ['availability', 'messages', 'notifications', 'assessments'];

test('the psychologist menu lists Dashboard, Sessions, Tasks, Training, Settings, in that order', () => {
  const { container } = render(<PsychologistLayout><p>page</p></PsychologistLayout>);
  const navs = container.querySelectorAll('nav');
  // The phone drawer and the laptop sidebar draw the same list.
  expect(navs).toHaveLength(2);
  for (const nav of navs) {
    const links = within(nav).getAllByRole('link');
    expect(links.map((a) => [a.textContent.trim(), a.getAttribute('href')])).toEqual(MENU);
  }
  expect(screen.getAllByText('page')).toHaveLength(1);
});

test('no Availability, Messages, Notifications or Assessments item (Q11, OQ-6)', () => {
  const { container } = render(<PsychologistLayout><p>page</p></PsychologistLayout>);
  for (const nav of container.querySelectorAll('nav')) {
    const text = nav.textContent;
    for (const label of ['Availability', 'Messages', 'Notifications', 'Assessments']) expect(text).not.toContain(label);
    for (const a of within(nav).getAllByRole('link')) {
      expect(OFF_MENU.some((p) => a.getAttribute('href').startsWith(`/psychologist/${p}`))).toBe(false);
    }
  }
});

test('the four pages still exist at their address under the psychologist layout', () => {
  for (const p of OFF_MENU) {
    const f = path.join(process.cwd(), 'src/app/psychologist', p, 'page.js');
    expect([p, fs.existsSync(f)]).toEqual([p, true]);
  }
});
