/** @jest-environment jsdom */
import { useState } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import BoardRoot from '@/components/admin/BoardRoot';
import { FormDrawer, readSubmitError } from '@/components/admin/kit';
import { Input } from '@/components/board/base/input/input';

function Harness({ onSubmit = jest.fn(), onClose = jest.fn(), validate, focusFirstError }) {
  const [open, setOpen] = useState(true);
  return (
    <BoardRoot>
      <FormDrawer
        isOpen={open}
        onClose={() => {
          onClose();
          setOpen(false);
        }}
        title="New lead"
        initialValues={{ name: '', email: '' }}
        validate={validate}
        onSubmit={onSubmit}
        focusFirstError={focusFirstError}
      >
        {(form) => (
          <>
            <Input label="Name" {...form.field('name')} />
            <Input label="Email" {...form.field('email')} />
          </>
        )}
      </FormDrawer>
    </BoardRoot>
  );
}

const dialog = () => screen.queryByRole('dialog', { name: 'New lead' });

test('a client-side error shows next to its field and blocks the submit', async () => {
  const onSubmit = jest.fn();
  render(<Harness onSubmit={onSubmit} validate={(v) => ({ name: v.name ? null : 'Enter a name.' })} />);
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  const name = screen.getByLabelText('Name');
  expect(await screen.findByText('Enter a name.')).toBeInTheDocument();
  expect(name).toHaveAttribute('aria-invalid', 'true');
  expect(name.getAttribute('aria-describedby')).toContain(screen.getByText('Enter a name.').id);
  expect(onSubmit).not.toHaveBeenCalled();
});

test('server field errors show by their fields and keep the drawer open', async () => {
  const err = Object.assign(new Error('Check the form'), { errors: { email: 'That email is taken.' } });
  const onSubmit = jest.fn().mockRejectedValue(err);
  const onClose = jest.fn();
  render(<Harness onSubmit={onSubmit} onClose={onClose} />);
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.co' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save' })); });
  expect(onSubmit).toHaveBeenCalledWith({ name: '', email: 'a@b.co' }, { setValues: expect.any(Function) });
  expect(await screen.findByText('That email is taken.')).toBeInTheDocument();
  expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
  expect(onClose).not.toHaveBeenCalled();
});

test('focusFirstError: a refused save focuses the first wrong field, each time; without it focus stays', async () => {
  const validate = () => ({ email: 'Enter an email.', name: 'Enter a name.' });
  const { unmount } = render(<Harness validate={validate} focusFirstError />);
  for (let i = 0; i < 2; i += 1) {
    act(() => screen.getByLabelText('Email').focus());
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.getByLabelText('Name')).toHaveFocus());
  }
  unmount();
  render(<Harness validate={validate} />);
  act(() => screen.getByLabelText('Email').focus());
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByText('Enter a name.')).toBeInTheDocument();
  expect(screen.getByLabelText('Email')).toHaveFocus();
});

test('closing with unsaved changes asks first; Keep editing stays, Discard closes', async () => {
  const onClose = jest.fn();
  render(<Harness onClose={onClose} />);
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Asha' } });
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(await screen.findByRole('alertdialog', { name: 'Discard changes?' })).toBeInTheDocument();
  expect(onClose).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  expect(screen.getByLabelText('Name')).toHaveValue('Asha');

  // Escape on the drawer asks too.
  fireEvent.keyDown(screen.getByLabelText('Name'), { key: 'Escape' });
  expect(await screen.findByRole('alertdialog', { name: 'Discard changes?' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
});

test('closing a clean form does not ask', async () => {
  const onClose = jest.fn();
  render(<Harness onClose={onClose} />);
  expect(dialog()).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
});

test('a successful save closes without asking', async () => {
  const onSubmit = jest.fn().mockResolvedValue({ id: 'l1' });
  const onClose = jest.fn();
  render(<Harness onSubmit={onSubmit} onClose={onClose} />);
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Asha' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save' })); });
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
});

test('readSubmitError: field errors, express-style details, or a message', () => {
  expect(readSubmitError(Object.assign(new Error('x'), { errors: { a: 'A', b: '' } }))).toEqual({ fieldErrors: { a: 'A' }, formError: null });
  expect(readSubmitError(Object.assign(new Error('x'), { details: [{ path: 'c', msg: 'C' }] }))).toEqual({ fieldErrors: { c: 'C' }, formError: null });
  expect(readSubmitError(new Error('Server says no'))).toEqual({ fieldErrors: {}, formError: 'Server says no' });
});

test('isSubmitDisabled holds Save with its own label', () => {
  render(
    <BoardRoot>
      <FormDrawer isOpen onClose={() => {}} title="Upload" isSubmitDisabled submitDisabledLabel="Uploading…" onSubmit={jest.fn()}>
        <p>Body</p>
      </FormDrawer>
    </BoardRoot>,
  );
  expect(screen.getByRole('button', { name: 'Uploading…' })).toBeDisabled();
});

test('reset puts in other values that count as unchanged: closing does not ask', async () => {
  const onClose = jest.fn();
  render(
    <BoardRoot>
      <FormDrawer isOpen onClose={onClose} title="New lead" initialValues={{ name: 'Old' }} onSubmit={jest.fn()}>
        {(form) => (
          <>
            <Input label="Name" {...form.field('name')} />
            <button type="button" onClick={() => form.reset({ name: 'As it is now' })}>Reload</button>
          </>
        )}
      </FormDrawer>
    </BoardRoot>,
  );
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Typed' } });
  fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
  expect(screen.getByLabelText('Name')).toHaveValue('As it is now');
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  expect(screen.queryByText('Discard changes?')).not.toBeInTheDocument();
});

test('an error that says an earlier save worked is shown as good news, and the drawer stays; a failure after it is one', async () => {
  const onSubmit = jest.fn().mockRejectedValueOnce(Object.assign(new Error('Saved before.'), { saved: true })).mockRejectedValueOnce(new Error('Failed.'));
  render(<Harness onSubmit={onSubmit} />);
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save' })); });
  expect(screen.getByRole('alert')).toHaveTextContent('Saved before.');
  expect(screen.getByRole('alert')).toHaveClass('text-notification-success-foreground');
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save' })); });
  expect(screen.getByRole('alert')).toHaveTextContent('Failed.');
  expect(screen.getByRole('alert')).toHaveClass('text-notification-error-foreground');
});
