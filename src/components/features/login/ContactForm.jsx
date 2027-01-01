'use client';

import { Input } from '@/components/primitives/Input';
import { EMPTY_ABOUT, aboutFieldError } from './AboutYouForm';
import s from './PhoneBookingSteps.module.css';

/**
 * The two things Booking asks a new person for (Figma 10902:8176, 10902:8273): a name and
 * an email, with the phone's autofill (`name`, `email`) and "next" / "go" on its keyboard.
 *
 *   <ContactForm value={about} onChange={setAbout} form={useFormErrors()} />
 *
 * `value` is AboutYouForm's { name, year, gender, email }: the year and the gender are not
 * asked and pass through as they are. `form` shows a field's error when it is left; the
 * button runs `form.check(contactFieldErrors(value))`. `showEmail={false}` leaves the
 * email out (an account that has one).
 */
export function ContactForm({ value, onChange, form, showEmail = true }) {
  const v = value || EMPTY_ABOUT;
  const bind = (k) => ({
    value: v[k] || '',
    onChange: (text) => {
      const next = { ...v, [k]: text };
      onChange?.(next);
      form?.recheck(k, aboutFieldError(k, next));
    },
    ...(form ? {
      ...form.field(k),
      // An empty box left on the way to somewhere else is not an error yet; Continue says it.
      onBlur: () => { if (v[k]) form.show(k, aboutFieldError(k, v)); },
    } : {}),
    className: s.field,
    inputClassName: s.input,
  });
  return (
    <div className={s.fields} data-contact-form="">
      <Input label="Name" name="name" autoComplete="name" autoCapitalize="words" enterKeyHint={showEmail ? 'next' : 'go'} placeholder="First name is fine" {...bind('name')} />
      {showEmail ? (
        <Input label="Email" name="email" type="email" inputMode="email" autoComplete="email" enterKeyHint="go" placeholder="you@email.com" {...bind('email')} />
      ) : null}
    </div>
  );
}

export default ContactForm;
