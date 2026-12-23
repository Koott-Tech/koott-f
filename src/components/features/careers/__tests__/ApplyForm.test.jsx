/** @jest-environment jsdom */
import { act, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ApplyForm } from '../ApplyForm';

test('a text longer than koott-b keeps: a line at its box, focus there, nothing sent and nothing cut off', async () => {
  const send = jest.fn(async () => ({ ok: true, json: async () => ({ success: true }) }));
  render(<ApplyForm send={send} />);
  const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  const press = () => act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Send application' })); });
  type(/Full name/, 'Made Up');
  type(/^Email/, 'made-up@example.test');
  type(/A few lines about you/, 'a'.repeat(4001));
  await press();
  const note = screen.getByLabelText(/A few lines about you/);
  expect(screen.getByText('Please shorten this to 4,000 characters.')).toBeInTheDocument();
  expect(note).toHaveFocus();
  expect(note).toBeInvalid();
  expect(note.value).toHaveLength(4001);
  expect(send).not.toHaveBeenCalled();

  type(/A few lines about you/, 'a'.repeat(4000));
  expect(screen.queryByText('Please shorten this to 4,000 characters.')).not.toBeInTheDocument();
  await press();
  expect(send.mock.calls[0][0].cover_note).toHaveLength(4000);
});
