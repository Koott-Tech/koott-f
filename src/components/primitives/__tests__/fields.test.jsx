/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Button } from '../Button';
import { useFormErrors } from '../Field';
import { Input } from '../Input';
import { OtpField } from '../OtpField';
import { PhoneField, digitsFor } from '../PhoneField';
import { Select } from '../Select';
import { TextArea } from '../TextArea';

// Story 1.4: Input, TextArea, OtpField, PhoneField, Select and the form error
// pattern (useFormErrors).

const boxesOf = () => screen.getAllByRole('textbox', { name: /^Digit \d of 6$/ });

function setWide(wide) {
  window.matchMedia = (query) => ({
    matches: wide && /min-width: 600px/.test(query),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  });
}

afterEach(() => {
  delete window.matchMedia;
});

describe('Input and TextArea', () => {
  test('a visible label, 16px-class control, and an error linked by aria-describedby', () => {
    render(<Input label="Your name" errorMessage="Enter your name." />);
    const input = screen.getByRole('textbox', { name: 'Your name' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    const error = screen.getByText('Enter your name.');
    const id = error.closest('[id]').id;
    expect(input.getAttribute('aria-describedby')).toContain(id);
  });

  test('typing calls onChange; disabled refuses input', async () => {
    const onChange = jest.fn();
    render(
      <>
        <TextArea label="Note" onChange={onChange} />
        <Input label="Locked" isDisabled />
      </>,
    );
    await userEvent.type(screen.getByRole('textbox', { name: 'Note' }), 'Hi');
    expect(onChange).toHaveBeenLastCalledWith('Hi');
    expect(screen.getByRole('textbox', { name: 'Locked' })).toBeDisabled();
  });
});

describe('OtpField', () => {
  test('the first box carries one-time-code autocomplete; every box opens the numeric keypad', () => {
    render(<OtpField label="6-digit code" />);
    const boxes = boxesOf();
    expect(boxes).toHaveLength(6);
    expect(boxes[0]).toHaveAttribute('autocomplete', 'one-time-code');
    for (const box of boxes) expect(box).toHaveAttribute('inputmode', 'numeric');
    expect(screen.getByRole('group', { name: '6-digit code' })).toBeInTheDocument();
  });

  test('pasting six digits into the first box fills all six and focuses the last', async () => {
    const onChange = jest.fn();
    const onComplete = jest.fn();
    render(<OtpField label="6-digit code" onChange={onChange} onComplete={onComplete} />);
    const boxes = boxesOf();
    boxes[0].focus();
    await userEvent.paste('123456');
    expect(boxes.map((b) => b.value)).toEqual(['1', '2', '3', '4', '5', '6']);
    expect(boxes[5]).toHaveFocus();
    expect(onChange).toHaveBeenLastCalledWith('123456');
    expect(onComplete).toHaveBeenCalledWith('123456');
  });

  test('a paste with spaces or dashes keeps the digits', async () => {
    render(<OtpField label="Code" />);
    const boxes = boxesOf();
    boxes[0].focus();
    await userEvent.paste('12-34 56');
    expect(boxes.map((b) => b.value).join('')).toBe('123456');
  });

  test('typing moves forward; Backspace in an empty box moves back and clears it', async () => {
    render(<OtpField label="Code" />);
    const boxes = boxesOf();
    await userEvent.click(boxes[0]);
    await userEvent.keyboard('47');
    expect(boxes[0]).toHaveValue('4');
    expect(boxes[1]).toHaveValue('7');
    expect(boxes[2]).toHaveFocus();
    await userEvent.keyboard('{Backspace}');
    expect(boxes[1]).toHaveFocus();
    expect(boxes[1]).toHaveValue('');
    expect(boxes[0]).toHaveValue('4');
  });

  test('letters are ignored; an error is linked to every box', async () => {
    render(<OtpField label="Code" errorMessage="That code didn't work. Check it and try again." />);
    const boxes = boxesOf();
    await userEvent.click(boxes[0]);
    await userEvent.keyboard('a');
    expect(boxes[0]).toHaveValue('');
    const errorId = screen.getByText("That code didn't work. Check it and try again.").closest('[id]').id;
    for (const box of boxes) {
      expect(box.getAttribute('aria-describedby')).toContain(errorId);
      expect(box).toHaveAttribute('aria-invalid', 'true');
    }
  });
});

describe('PhoneField', () => {
  test('+91 is preset and the number field opens the phone keypad', () => {
    render(<PhoneField />);
    expect(screen.getByRole('button', { name: /Country code/ })).toHaveTextContent('+91');
    const number = screen.getByRole('textbox', { name: 'Mobile number' });
    expect(number).toHaveAttribute('type', 'tel');
    expect(number).toHaveAttribute('inputmode', 'tel');
    expect(number).toHaveAttribute('autocomplete', 'tel-national');
    expect(digitsFor('+91')).toBe(10);
  });

  test('keeps digits only', async () => {
    const onChange = jest.fn();
    render(<PhoneField onChange={onChange} />);
    await userEvent.type(screen.getByRole('textbox', { name: 'Mobile number' }), '98a7');
    expect(onChange).toHaveBeenLastCalledWith('987');
  });
});

function SampleForm({ onSend }) {
  const form = useFormErrors();
  const [phone, setPhone] = useState('');
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (form.check({ phone: phone.length === 10 ? null : 'Enter a 10-digit mobile number.' })) onSend(phone);
      }}
    >
      <Input label="Your name" />
      <PhoneField {...form.field('phone')} value={phone} onChange={(v) => { setPhone(v); form.clear('phone'); }} />
      <Button type="submit" size="lg">Continue</Button>
    </form>
  );
}

describe('the form error pattern (useFormErrors)', () => {
  test('Continue stays enabled; a tap shows the error under the field, links it and focuses the field', async () => {
    const onSend = jest.fn();
    render(<SampleForm onSend={onSend} />);
    const continueButton = screen.getByRole('button', { name: 'Continue' });
    expect(continueButton).toBeEnabled();
    await userEvent.click(continueButton);
    const number = screen.getByRole('textbox', { name: 'Mobile number' });
    const error = await screen.findByText('Enter a 10-digit mobile number.');
    expect(number.getAttribute('aria-describedby')).toContain(error.closest('[id]').id);
    await waitFor(() => expect(number).toHaveFocus());
    expect(onSend).not.toHaveBeenCalled();

    await userEvent.type(number, '9876543210');
    expect(screen.queryByText('Enter a 10-digit mobile number.')).toBeNull();
    await userEvent.click(continueButton);
    expect(onSend).toHaveBeenCalledWith('9876543210');
  });
});

describe('Select', () => {
  const items = [
    { id: 'ml', label: 'Malayalam' },
    { id: 'en', label: 'English' },
    { id: 'hi', label: 'Hindi' },
  ];

  test('on a phone it opens a sheet list; arrow keys and Enter choose', async () => {
    setWide(false);
    const onChange = jest.fn();
    render(<Select label="Language" items={items} onSelectionChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: /Language/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Language' });
    const list = within(dialog).getByRole('listbox');
    await waitFor(() => expect(list.contains(document.activeElement)).toBe(true));
    // Nothing chosen yet: the list has focus; the first arrow lands on the first option.
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenCalledWith('en');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  test('from 600 it opens a popover (no dialog)', async () => {
    setWide(true);
    render(<Select label="Language" items={items} defaultSelectedKey="ml" />);
    await userEvent.click(screen.getByRole('button', { name: /Language/ }));
    const list = await screen.findByRole('listbox');
    expect(document.querySelector('[data-k-sheet]')).toBeNull();
    expect(screen.getByTestId('select-popover')).toContainElement(list);
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(screen.getByRole('button', { name: /Language/ })).toHaveTextContent('Hindi');
  });
});

