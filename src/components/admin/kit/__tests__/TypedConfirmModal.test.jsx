/** @jest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import BoardRoot from '@/components/admin/BoardRoot';
import { TypedConfirmModal } from '@/components/admin/kit';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

function setup(onConfirm = jest.fn()) {
  render(
    <BoardRoot>
      <TypedConfirmModal isOpen onOpenChange={() => {}} title="Delete client" expectedText="Asha Menon"
        confirmLabel="Delete" onConfirm={onConfirm} />
    </BoardRoot>,
  );
  return { input: screen.getByRole('textbox'), button: screen.getByRole('button', { name: 'Delete' }), onConfirm };
}

test('confirm is disabled until the expected text is typed', () => {
  const { input, button, onConfirm } = setup();
  expect(button).toBeDisabled();
  fireEvent.change(input, { target: { value: 'Asha' } });
  expect(button).toBeDisabled();
  fireEvent.change(input, { target: { value: '  asha MENON ' } });
  expect(button).toBeEnabled();
  fireEvent.click(button);
  expect(onConfirm).toHaveBeenCalledTimes(1);
});

test('Enter in the field confirms only once the text matches', () => {
  const { input, onConfirm } = setup();
  fireEvent.change(input, { target: { value: 'Asha' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(onConfirm).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: 'Asha Menon' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(onConfirm).toHaveBeenCalledTimes(1);
});

test('the field starts empty again when the parent closes and reopens it', () => {
  const props = { onOpenChange: () => {}, title: 'Delete client', expectedText: 'Asha Menon', confirmLabel: 'Delete' };
  const view = render(<BoardRoot><TypedConfirmModal isOpen {...props} /></BoardRoot>);
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Asha Menon' } });
  view.rerender(<BoardRoot><TypedConfirmModal isOpen={false} {...props} /></BoardRoot>);
  view.rerender(<BoardRoot><TypedConfirmModal isOpen {...props} /></BoardRoot>);
  expect(screen.getByRole('textbox')).toHaveValue('');
});
