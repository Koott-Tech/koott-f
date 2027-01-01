/** @jest-environment jsdom */
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { SUPPORT_EMAIL, SUPPORT_MAILTO, SUPPORT_PHONE_INTL, SUPPORT_TEL } from '@/lib/contact';

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }) }));

import Help from '@/components/features/account/Help';

// Help and care team (Figma 10947:10770): every row goes somewhere that works.
test('the care team, the four quick answers, phone and email from lib/contact, the emergency line', () => {
  render(<Help />);
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  const to = (name) => screen.getByRole('link', { name }).getAttribute('href');
  expect(to('Chat with us')).toMatch(/^https:\/\/wa\.me\/918606040400\?text=/);
  expect(to('I can’t join my session')).toContain(encodeURIComponent('I can’t join my session'));
  expect(to('Change or cancel a session')).toBe('/profile/sessions');
  expect(to('Payments and refunds')).toBe('/profile/payments');
  expect(to('It didn’t feel right with my therapist')).toContain(encodeURIComponent('it didn’t feel right with my therapist'));
  expect(to(`Call us on ${SUPPORT_PHONE_INTL}`)).toBe(SUPPORT_TEL);
  expect(to(`Email us at ${SUPPORT_EMAIL}`)).toBe(SUPPORT_MAILTO);
  expect(to('1-800-891-4416')).toBe('tel:18008914416');
  expect(screen.getByText(/^In an emergency, call Tele MANAS on/)).toHaveTextContent('In an emergency, call Tele MANAS on 1-800-891-4416. It’s free, day and night.');
});
