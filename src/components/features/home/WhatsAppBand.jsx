/**
 * The WhatsApp band (D2.4; Figma "Media card" 10699:13834 in the confirmed
 * Home frame 10699:12890). The SEO doc puts it right after the therapist list
 * (item c, "Not sure who to choose?"); it replaces the old help card there.
 *
 * Lime-50, Figma's faint doodle pattern at 20%, a white arc cut into its top
 * and bottom edge; the heading in three lines ("care team" on a violet
 * highlight, the WhatsApp mark before "WhatsApp."), then the lime "Let's chat",
 * which opens the care team's chat (lib/contact) with a first line typed.
 * Words: homeContent WHATSAPP_BAND (D11.6: Figma's own, "Not sure, who to choose?").
 *
 * Order (D11.6): on phones and tablets it follows "Why people trust Koott" and
 * "Recognised by" (Figma 10707:12493); the laptop frame (10759:6581) keeps it
 * right after the therapist list. Home draws it in both places with `only`:
 * 'laptop' shows from 1100 only, 'phone' below 1100 only; with no `only` it
 * always shows. The hidden copy is display:none, so it is never read out.
 */

import Image from 'next/image';
import clsx from 'clsx';
import { Button } from '@/components/primitives/Button';
import { whatsappUrl } from '@/lib/contact';
import { WHATSAPP_BAND as W } from './homeContent';
import s from './WhatsAppBand.module.css';

export default function WhatsAppBand({ only }) {
  const id = only ? `home-whatsapp-${only}` : 'home-whatsapp';
  return (
    <section
      className={clsx(s.band, only === 'phone' && s.onlyPhone, only === 'laptop' && s.onlyLaptop)}
      aria-labelledby={id}
    >
      <Image className={s.pattern} src="/design/home5/whatsapp-pattern.webp" alt="" width={640} height={940} sizes="640px" aria-hidden="true" />
      <Image className={s.curveTop} src="/design/home5/whatsapp-curve.svg" alt="" width={900} height={217} unoptimized aria-hidden="true" />
      <Image className={s.curveBottom} src="/design/home5/whatsapp-curve.svg" alt="" width={900} height={217} unoptimized aria-hidden="true" />
      <div className={s.inner}>
        <h2 className={s.title} id={id}>
          <span className={s.ask}>{W.eyebrow}</span>
          <br />
          {W.before}<span className={s.highlight}>{W.highlight}</span>{W.after}
          <br />
          <span className={s.brand}>
            <Image className={s.mark} src="/design/home5/whatsapp.webp" alt="" width={33} height={33} style={{ width: 'var(--wa-mark, 32.921px)', height: 'var(--wa-mark, 32.921px)' }} />
            {W.brand}
          </span>
        </h2>
        <div className={s.actionRow}>
          <Button kind="primary" size="lg" href={whatsappUrl(W.message)} target="_blank" rel="noreferrer" className={s.action}>
            {W.action}
            <span className={s.visuallyHidden}> on WhatsApp (opens in a new tab)</span>
          </Button>
        </div>
      </div>
    </section>
  );
}
