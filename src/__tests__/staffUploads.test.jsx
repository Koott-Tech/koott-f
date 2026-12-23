/** @jest-environment jsdom */
/**
 * A file waits up to a minute for its turn at koott-b (story 5.9). Until its answer is in,
 * the button says so and cannot be pressed, by mouse or by keyboard: a second press would send
 * the file again. The other staff upload buttons were like this already.
 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('../lib/api/staff', () => ({
  tasksApi: { get: jest.fn(), attachments: jest.fn(async () => ({ attachments: [] })), uploadAttachment: jest.fn() },
}));
jest.mock('../components/admin/kit/DetailDrawer', () => ({ __esModule: true, default: ({ children }) => <div>{children}</div> }));
jest.mock('../components/tasks/taskUi', () => ({
  ...jest.requireActual('../components/tasks/taskUi'),
  usePeople: () => ({ people: [], teams: [] }),
}));

import { FilePickButton } from '../components/admin/eventPages/editor/eventFields';
import TaskDrawer from '../components/tasks/TaskDrawer';
import { tasksApi } from '../lib/api/staff';

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

test('the event page editor', () => {
  const button = (uploading) => <FilePickButton accept="image/*" uploading={uploading} label="Upload image" onFile={() => {}} />;
  const { rerender } = render(button(false));
  expect(screen.getByRole('button', { name: 'Upload image' })).toBeEnabled();
  rerender(button(true));
  expect(screen.getByRole('button', { name: 'Uploading...' })).toBeDisabled();
});

test('a task', async () => {
  const task = { id: 't-1', title: 'Call the printer', status: 'todo', priority: 'normal', checklist: [], assignee: { type: 'person', key: 'person:u-1', name: 'Test Person' }, creator: { name: 'Test Person' } };
  tasksApi.get.mockResolvedValue({ task, comments: [], events: [], history: [] });
  let refuse;
  tasksApi.uploadAttachment.mockReturnValue(new Promise((_, reject) => { refuse = reject; }));
  await act(async () => { render(<TaskDrawer taskId="t-1" me={{ id: 'u-1' }} role="admin" onClose={() => {}} />); });
  const input = document.querySelector('input[type="file"]');
  expect(input).toBeEnabled();
  await act(async () => { fireEvent.change(input, { target: { files: [new File(['x'], 'poster.pdf')] } }); });
  expect(screen.getByText('Uploading…')).toBeInTheDocument();
  expect(input).toBeDisabled();
  await act(async () => { refuse(new Error('Many files are being uploaded right now.')); });
  expect(input).toBeEnabled(); // it can be sent again, and says why
  expect(screen.getByText('Many files are being uploaded right now.')).toBeInTheDocument();
});
