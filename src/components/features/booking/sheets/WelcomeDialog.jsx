'use client';

import { Button } from '@/components/primitives/Button';
import { Sheet } from '@/components/primitives/Sheet';
import s from './Sheets.module.css';

/** "We found your account": a returning number was signed in (today's words). */
export function WelcomeDialog({ welcome, onClose }) {
  return (
    <Sheet isOpen={Boolean(welcome)} onOpenChange={(o) => { if (!o) onClose(); }} title="We found your account">
      <div className={s.body}>
        <p className={s.p}>
          {welcome?.name ? `Welcome back, ${welcome.name}! ` : 'Welcome back! '}
          {welcome?.phone} is linked to your Koott account, so we&apos;ve signed you in.
        </p>
        <Button size="lg" fullWidth onPress={onClose}>Continue booking</Button>
      </div>
    </Sheet>
  );
}

export default WelcomeDialog;
