/** @jest-environment jsdom */
// Story 5.2: the therapist's notes window reads a report by the shared headings
// (lib/sessionReport). The texts are made up; the private notes are covered in
// components/__tests__/privateNotesScreens.test.jsx.
import { act, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import SessionNotesModal from '@/components/staff/SessionNotesModal';

jest.mock('../../../lib/api/staff', () => ({
  psychologistApi: { getPrivateNotePasswordStatus: jest.fn().mockResolvedValue({ data: { hasPassword: true } }) },
}));

test('each part under its own title, a message with dashes in it whole', async () => {
  const report = 'Sleep diary helps --- keep it.\n\n--- message to operations ---\nBook the next one -- evening\n\n--- Operation Attachments ---\n- [plan [2].pdf]: /files/plan.pdf';
  render(<SessionNotesModal isOpen session={{ id: 's1', status: 'completed', report }} onClose={() => {}} />);
  await act(async () => {});
  expect(screen.getByText('Message to other therapist').nextSibling).toHaveTextContent('Sleep diary helps --- keep it.');
  expect(screen.getByText('Operations Note').nextSibling).toHaveTextContent('Book the next one -- evening');
  expect(screen.getByRole('link', { name: /View Attachment/ })).toHaveAttribute('href', 'http://localhost/files/plan.pdf');
  expect(screen.queryByText('Client Opening Statement')).toBeNull();
});
