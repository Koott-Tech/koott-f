/** @jest-environment jsdom */
/**
 * Story 6.1, requirement 5 (Flow 5): Contact's form. The career-only fields,
 * validation on send (the line under the field, linked by aria-describedby,
 * focus there, the button enabled), today's body to /api/contact, the sent
 * state with "Chat with us", and the failure block keeping what was typed.
 */
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ContactPage } from '../ContactPage';
import {
  ContactForm, FAILED_LINE, NETWORK_LINE, SENT_LINE, contactBody, contactErrors, failureLine,
} from '../ContactForm';

jest.mock('../../../../analytics', () => ({ analyticsContext: () => ({ source: 'jest' }) }));

let realFetch;
beforeEach(() => { realFetch = global.fetch; });
afterEach(() => { global.fetch = realFetch; });

const FORM = { name: 'Anjali', phone: '9847012345', email: 'a@example.com', reason: 'General enquiry', position: 'Psychologist', message: 'Hello' };

describe('the body (today\'s, key for key)', () => {
  test('same keys in the same order; a hidden Position is \'\' and a hidden attachment null', () => {
    const body = contactBody(FORM, { file: { name: 'cv.pdf' }, analytics: { a: 1 } });
    expect(Object.keys(body)).toEqual(['name', 'phone', 'email', 'reason', 'position', 'message', 'fileName', 'analytics']);
    expect(body).toEqual({ ...FORM, position: '', fileName: null, analytics: { a: 1 } });
  });

  test('Careers sends the position and the file\'s name; another country code goes before the number', () => {
    const body = contactBody({ ...FORM, reason: 'Careers', phone: '501234567' }, { country: '+971', file: { name: 'cv.pdf' } });
    expect(body).toMatchObject({ position: 'Psychologist', fileName: 'cv.pdf', phone: '+971 501234567', analytics: null });
  });
});

describe('validation lines', () => {
  test('every field, in the form\'s order', () => {
    expect(Object.entries(contactErrors({ name: ' ', phone: '98470', email: 'x@', reason: '', position: '', message: '' }))).toEqual([
      ['name', 'Enter your name.'],
      ['phone', 'Enter a 10-digit mobile number.'],
      ['email', 'Enter an email like name@example.com.'],
      ['reason', 'Choose an option.'],
      ['message', 'Enter your message.'],
    ]);
    expect(contactErrors(FORM)).toEqual({});
    expect(contactErrors({ ...FORM, phone: '501234567' }, '+971')).toEqual({});
  });

  test('the failure line: the route\'s with care@koott.in; a 429 shows koott-b\'s own; nothing said → today\'s', () => {
    expect(failureLine(502, { message: 'We couldn’t send that just now.' })).toBe(FAILED_LINE);
    expect(failureLine(429, { message: 'Too many requests, please try again later.' })).toBe('Too many requests, please try again later.');
    expect(failureLine(500, {})).toBe(FAILED_LINE);
  });
});

describe('the form', () => {
  test('today\'s labels, "Your message" and "Send message"; Position and Attachment only for Careers', () => {
    render(<ContactForm />);
    for (const name of ['Name', 'Email', 'Your message']) expect(screen.getByRole('textbox', { name })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Phone' })).toHaveAttribute('id', 'c-phone');
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAttribute('id', 'c-name');
    expect(screen.getByRole('textbox', { name: 'Your message' })).toHaveAttribute('id', 'c-msg');
    expect(screen.getByRole('button', { name: 'Send message' })).toBeEnabled();
    expect(screen.queryByText('Position (If Career)')).toBeNull();
    expect(screen.queryByText('Attachment')).toBeNull();
    expect(document.getElementById('c-reason')).not.toBeNull();
  });

  test('send with the phone empty: the line under the phone, linked, focus there, the button still enabled; nothing posted', async () => {
    global.fetch = jest.fn();
    render(<ContactForm />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'Anjali' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Send message' })); });
    const phone = screen.getByRole('textbox', { name: 'Phone' });
    expect(screen.getByText('Enter a 10-digit mobile number.')).toBeInTheDocument();
    const described = phone.getAttribute('aria-describedby').split(' ').map((id) => document.getElementById(id)?.textContent);
    expect(described).toContain('Enter a 10-digit mobile number.');
    expect(phone).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Send message' })).toBeEnabled();
    expect(global.fetch).not.toHaveBeenCalled();
  });
});

describe('the page', () => {
  test('today\'s words: the head, the three ways, the book bar; no banner image', () => {
    const { container } = render(<ContactPage />);
    expect(screen.getByRole('heading', { level: 2, name: 'WHY PEOPLE TALK?' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'care@koott.in' })).toHaveAttribute('href', 'mailto:care@koott.in');
    expect(screen.getByRole('link', { name: 'hr@koott.in' })).toHaveAttribute('href', 'mailto:hr@koott.in');
    const phones = screen.getAllByRole('link', { name: '+91 86060 40400' }).map((a) => a.getAttribute('href'));
    expect(phones).toEqual(['tel:+918606040400', 'https://wa.me/918606040400']);
    expect(screen.getByRole('link', { name: 'Book a Therapist' })).toHaveAttribute('href', '/book-malayali-psychologists');
    expect(container.querySelector('img')).toBeNull();
  });
});

describe('a send that may not go yet', () => {
  // The reason is a react-aria Select (a list in a popover or sheet); choosing from it, the send
  // and the route's answers run in a browser in e2e/journeys/public-forms and content-pages.
  test('everything but the reason filled: only that line, nothing posted, everything typed kept', async () => {
    global.fetch = jest.fn();
    render(<ContactForm />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'Anjali' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Phone' }), { target: { value: '98470 12345' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Email' }), { target: { value: 'a@example.com' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Your message' }), { target: { value: 'Hello' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Send message' })); });
    expect(screen.getByText('Choose an option.')).toBeInTheDocument();
    for (const line of ['Enter your name.', 'Enter a 10-digit mobile number.', 'Enter an email like name@example.com.', 'Enter your message.']) {
      expect(screen.queryByText(line)).toBeNull();
    }
    expect(global.fetch).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox', { name: 'Phone' })).toHaveValue('9847012345');
    expect(screen.getByRole('textbox', { name: 'Your message' })).toHaveValue('Hello');
  });

  test('today\'s lines, word for word', () => {
    expect(SENT_LINE).toBe('Thanks — we’ll get back to you shortly.');
    expect(FAILED_LINE).toBe('We couldn’t send that just now. Please email care@koott.in.');
    expect(NETWORK_LINE).toBe('Network problem. Please email care@koott.in.');
  });
});
