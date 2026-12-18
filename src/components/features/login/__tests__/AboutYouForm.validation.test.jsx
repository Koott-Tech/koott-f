/** @jest-environment jsdom */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { useState } from 'react';
import { Button } from '@/components/primitives/Button';
import { useFormErrors } from '@/components/primitives/Field';
import AboutYouForm, {
  EMAIL_HINT,
  EMPTY_ABOUT,
  aboutFieldError,
  aboutFieldErrors,
  aboutProblem,
  aboutValid,
} from '@/components/features/login/AboutYouForm';
import { BookingForStep } from '@/components/features/booking/steps/BookingForStep';
import { someoneFieldErrors, someoneProblem } from '@/components/features/booking/constants';

// D4.2 (B3): errors on leaving a field, under it; re-checked while typing once shown;
// Continue looks disabled but a press shows every error and focuses the first.

const year = new Date().getFullYear();
beforeEach(() => {
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
});

describe('aboutFieldErrors', () => {
  const full = { name: 'Ravi', year: String(year - 30), gender: '', email: 'ravi@example.com' };
  it('one message per field, null when fine', () => {
    expect(aboutFieldErrors(full)).toEqual({ name: null, year: null, email: null });
    expect(aboutFieldErrors(EMPTY_ABOUT)).toEqual({
      name: 'Please enter your name.',
      year: 'Please choose your year of birth.',
      email: EMAIL_HINT,
    });
    expect(aboutFieldError('email', { email: 'nope@' })).toBe('Enter a valid email, like name@example.com');
    expect(aboutFieldError('year', { year: String(year - 10) })).toMatch(/16 or older/);
  });
  it('leaves out an email the form does not draw or cannot change', () => {
    expect(aboutFieldErrors(EMPTY_ABOUT, { showEmail: false })).not.toHaveProperty('email');
    expect(aboutFieldErrors(EMPTY_ABOUT, { emailLocked: true })).not.toHaveProperty('email');
  });
  it('agrees with aboutValid (the rule booking and login send on)', () => {
    const cases = [full, EMPTY_ABOUT, { ...full, name: 'R' }, { ...full, email: 'x' }, { ...full, year: String(year - 15) }];
    for (const v of cases) {
      expect(Object.values(aboutFieldErrors(v)).every((m) => !m)).toBe(aboutValid(v));
      expect(Boolean(aboutProblem(v))).toBe(!aboutValid(v));
    }
  });
});

describe('someoneFieldErrors', () => {
  it('flags the same values someoneProblem does', () => {
    const cases = [
      { name: 'Amma', relationship: 'Parent', age: '62' },
      { name: '', relationship: 'Parent', age: '62' },
      { name: 'Amma', relationship: '', age: '62' },
      { name: 'Amma', relationship: 'Parent', age: '' },
      { name: 'Amma', relationship: 'Parent', age: '130' },
    ];
    for (const v of cases) {
      const errors = Object.values(someoneFieldErrors(v)).filter(Boolean);
      expect(errors[0] || '').toBe(someoneProblem(v));
    }
  });
});

/* The caller's side, as PhoneOtpFlow and BookingFlow do it. */
function Harness({ initial = EMPTY_ABOUT, onSubmit }) {
  const [about, setAbout] = useState(initial);
  const form = useFormErrors();
  return (
    <>
      <AboutYouForm value={about} onChange={setAbout} form={form} />
      <Button softDisabled={!aboutValid(about)} onPress={() => { if (form.check(aboutFieldErrors(about))) onSubmit(about); }}>
        Continue
      </Button>
    </>
  );
}

describe('AboutYouForm with a form', () => {
  it('no error while typing; the error shows on leaving the field, under it', () => {
    render(<Harness onSubmit={jest.fn()} />);
    const email = screen.getByLabelText('Email');
    fireEvent.focus(email);
    fireEvent.change(email, { target: { value: 'ravi@' } });
    expect(screen.queryByText(EMAIL_HINT)).toBeNull();
    fireEvent.blur(email);
    expect(screen.getByText(EMAIL_HINT)).toBeInTheDocument();
    expect(email).toHaveAttribute('aria-invalid', 'true');
    // linked to the field, so a screen reader reads it with the field
    const describedBy = email.getAttribute('aria-describedby') || '';
    expect(describedBy.split(' ').some((id) => document.getElementById(id)?.textContent.includes(EMAIL_HINT))).toBe(true);
  });

  it('once shown, the error clears as soon as the value is fixed', () => {
    render(<Harness onSubmit={jest.fn()} />);
    const email = screen.getByLabelText('Email');
    fireEvent.change(email, { target: { value: 'ravi@' } });
    fireEvent.blur(email);
    expect(screen.getByText(EMAIL_HINT)).toBeInTheDocument();
    fireEvent.change(email, { target: { value: 'ravi@example' } });
    expect(screen.getByText(EMAIL_HINT)).toBeInTheDocument();
    fireEvent.change(email, { target: { value: 'ravi@example.com' } });
    expect(screen.queryByText(EMAIL_HINT)).toBeNull();
    expect(email).not.toHaveAttribute('aria-invalid');
  });

  it('a field left empty shows its error; the others stay quiet', () => {
    render(<Harness onSubmit={jest.fn()} />);
    const name = screen.getByLabelText('Your name');
    fireEvent.blur(name);
    expect(screen.getByText('Please enter your name.')).toBeInTheDocument();
    expect(screen.queryByText(EMAIL_HINT)).toBeNull();
  });

  it('Continue looks disabled but a press shows every error, focuses the first and sends nothing', async () => {
    const onSubmit = jest.fn();
    render(<Harness onSubmit={onSubmit} />);
    const cont = screen.getByRole('button', { name: 'Continue' });
    expect(cont).toHaveAttribute('aria-disabled', 'true');
    expect(cont).not.toBeDisabled();
    await act(async () => { fireEvent.click(cont); });
    expect(screen.getByText('Please enter your name.')).toBeInTheDocument();
    expect(screen.getByText('Please choose your year of birth.')).toBeInTheDocument();
    expect(screen.getByText(EMAIL_HINT)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('Your name')).toHaveFocus());
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('the first invalid field in page order gets focus', async () => {
    render(<Harness initial={{ name: 'Ravi', year: String(year - 30), gender: '', email: 'x' }} onSubmit={jest.fn()} />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Continue' })); });
    expect(screen.queryByText('Please enter your name.')).toBeNull();
    await waitFor(() => expect(screen.getByLabelText('Email')).toHaveFocus());
  });

  it('a complete form is sent, and Continue is not marked disabled', async () => {
    const onSubmit = jest.fn();
    render(<Harness initial={{ name: 'Ravi', year: String(year - 30), gender: '', email: 'ravi@example.com' }} onSubmit={onSubmit} />);
    const cont = screen.getByRole('button', { name: 'Continue' });
    expect(cont).not.toHaveAttribute('aria-disabled');
    await act(async () => { fireEvent.click(cont); });
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('without `form` it draws as before: no errors on blur', () => {
    render(<AboutYouForm value={EMPTY_ABOUT} onChange={() => {}} />);
    fireEvent.blur(screen.getByLabelText('Email'));
    expect(screen.queryByText(EMAIL_HINT)).toBeNull();
  });
});

describe('BookingForStep with a form: someone else', () => {
  function Step() {
    const [someone, setSomeone] = useState({ name: '', relationship: '', age: '' });
    const form = useFormErrors();
    return (
      <BookingForStep
        about={{ name: 'Asha', year: String(year - 30), gender: '', email: 'a@b.co' }} onAbout={() => {}}
        emailLocked askEmail={false} who="someone" onWho={() => {}} someone={someone} onSomeone={setSomeone} form={form}
      />
    );
  }
  it('their age is checked on leaving it and clears once fixed', () => {
    render(<Step />);
    const age = screen.getByLabelText('Their age');
    fireEvent.change(age, { target: { value: '' } });
    fireEvent.blur(age);
    expect(screen.getByText('Please enter their age (0 to 120).')).toBeInTheDocument();
    fireEvent.change(age, { target: { value: '62' } });
    expect(screen.queryByText('Please enter their age (0 to 120).')).toBeNull();
  });
});
