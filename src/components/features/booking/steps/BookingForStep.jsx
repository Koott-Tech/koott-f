'use client';

import { Button } from '@/components/primitives/Button';
import { Input } from '@/components/primitives/Input';
import { Select } from '@/components/primitives/Select';
import { useEffect, useRef } from 'react';
import AboutYouForm, { aboutValid } from '@/components/features/login/AboutYouForm';
import { RELATIONSHIPS, someoneFieldErrors } from '../constants';
import s from './Steps.module.css';

const RELATIONSHIP_ITEMS = RELATIONSHIPS.map((r) => ({ id: r, label: r }));

/**
 * Booking for (Figma 10283:32545; B4), on every booking after the session mode.
 * Myself is the start: Your name, Year of birth with the age hint and Gender, from the
 * account where known; Email only when the account has none (koott-b needs one for the
 * order, Q11); no contact field. "Booking for someone else? Add details" switches to
 * Someone else: their name, relationship and age, sent in 3.14's structured shape.
 *
 * D4.2 (B3): `form` (BookingFlow's useFormErrors) checks each field when it is left
 * and shows its error under it (AboutYouForm's name / year / email, and theirName /
 * relationship / theirAge here).
 */
const SOMEONE_FIELD = { name: 'theirName', relationship: 'relationship', age: 'theirAge' };

export function BookingForStep({ about, onAbout, emailLocked, askEmail, who, onWho, someone, onSomeone, form }) {
  const forSomeone = who === 'someone';
  const latest = useRef(someone);
  useEffect(() => { latest.current = someone; });
  const set = (k) => (v) => {
    const next = { ...someone, [k]: v == null ? '' : String(v) };
    onSomeone(next);
    form?.recheck(SOMEONE_FIELD[k], someoneFieldErrors(next)[SOMEONE_FIELD[k]]);
  };
  const leave = (k) => () => form?.show(SOMEONE_FIELD[k], someoneFieldErrors(latest.current)[SOMEONE_FIELD[k]]);
  const bind = (k) => (form ? { ...form.field(SOMEONE_FIELD[k]), onBlur: leave(k) } : {});
  return (
    <div className={s.form}>
      {/* The client's own details stay on the order; with someone else they are only
          asked when the account does not have them yet. */}
      {(!forSomeone || !aboutValid(about)) && (
        <AboutYouForm value={about} onChange={onAbout} contact="" emailLocked={emailLocked} showEmail={askEmail} form={form} />
      )}
      <span className={s.rule} aria-hidden="true" />
      {forSomeone ? (
        <div className={s.form} data-booking-for="someone">
          <div className={s.someoneHead}>
            <h2 className={s.someoneTitle}>Someone else</h2>
            <Button kind="quiet" size="sm" onPress={() => onWho('myself')}>Book for myself</Button>
          </div>
          <Input label="Their name" autoComplete="off" value={someone.name} onChange={set('name')} {...bind('name')} />
          <Select
            label="Relationship"
            placeholder="Select"
            items={RELATIONSHIP_ITEMS}
            selectedKey={someone.relationship || null}
            onSelectionChange={set('relationship')}
            {...(form ? form.field('relationship') : {})}
            onOpenChange={(isOpen) => { if (!isOpen && form) setTimeout(leave('relationship'), 0); }}
          />
          <Input label="Their age" inputMode="numeric" autoComplete="off" value={String(someone.age ?? '')} onChange={(v) => set('age')(String(v).replace(/\D/g, '').slice(0, 3))} {...bind('age')} />
        </div>
      ) : (
        <div className={s.someoneRow}>
          <span className={s.someoneText}>Booking for someone else?</span>
          <Button kind="quiet" size="sm" onPress={() => onWho('someone')}>Add details</Button>
        </div>
      )}
    </div>
  );
}

export default BookingForStep;
