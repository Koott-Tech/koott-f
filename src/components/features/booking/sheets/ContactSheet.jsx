'use client';

import { useState } from 'react';
import { Button } from '@/components/primitives/Button';
import { useFormErrors } from '@/components/primitives/Field';
import { ContactForm } from '@/components/features/login/ContactForm';
import { contactFieldErrors, contactValid } from '@/components/features/login/AboutYouForm';
import look from '../look/Look.module.css';
import { BookingSheet } from './BookingSheet';

/**
 * The name and email (Figma 10902:8176) for a client already signed in whose account lacks
 * one of them: the order can't be made without. `onDone({ name, email })` keeps both for this
 * booking; closing it goes back to the plans.
 */
export function ContactSheet({ open, onClose, firstName, about, onDone }) {
  const [typed, setTyped] = useState(null); // null: nothing typed yet, the account's own
  const form = useFormErrors();
  const value = typed || about;
  const send = (e) => {
    e.preventDefault();
    if (form.check(contactFieldErrors(value))) onDone({ name: value.name.trim(), email: value.email.trim() });
  };
  return (
    <BookingSheet isOpen={open} onClose={onClose} title={firstName ? `What should ${firstName} call you?` : 'What should we call you?'}>
      <form noValidate onSubmit={send} className={look.contact}>
        <ContactForm value={value} onChange={setTyped} form={form} />
        <Button type="submit" kind="book" size="lg" fullWidth className={look.main} softDisabled={!contactValid(value)}>Continue to review</Button>
      </form>
    </BookingSheet>
  );
}

export default ContactSheet;
