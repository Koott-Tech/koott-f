'use client';

/**
 * Help and care team (/profile/help; Figma 10947:10770, 1 Jan 2027). Every Help pill opens it.
 *
 *   Talk to a person   the care team on WhatsApp
 *   Quick help         a session that can't be joined and a therapist who doesn't feel right
 *                      go to WhatsApp with the words begun; a change goes to My sessions;
 *                      payments and refunds to /profile/payments
 *   Call us, Email us  from lib/contact
 *   Tele MANAS         the national line, kept under them though the frame does not draw it
 */

import { SizedIcon } from '@/components/composites/SessionCard';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { trackCall, trackEmail, trackWhatsApp } from '@/components/site/WhatsAppButton';
import { Icon } from '@/components/primitives/Icon';
import { goBack } from '@/lib/clientJourney';
import { SUPPORT_EMAIL, SUPPORT_MAILTO, SUPPORT_PHONE_INTL, SUPPORT_TEL, TELE_MANAS_TEL, whatsappUrl } from '@/lib/contact';
import { MainButton, Screen, screenStyles as screen } from './Screen';
import styles from './Help.module.css';

const QUICK = [
  { icon: 'video-recorder', label: 'I can’t join my session', text: 'Hi Koott, I can’t join my session.' },
  { icon: 'clock-refresh', label: 'Change or cancel a session', href: '/profile/sessions' },
  { icon: 'receipt', label: 'Payments and refunds', href: '/profile/payments' },
  { icon: 'user-01', label: 'It didn’t feel right with my therapist', text: 'Hi Koott, it didn’t feel right with my therapist.' },
];

/* The three faces over the card, with the badge and its mark: each file holds its own white ring
   and shadow, so it stands a little outside the circle it draws. */
const FACES = [
  { src: '/design/koott/care-1.png', size: 88, left: -7, top: -2 },
  { src: '/design/koott/care-3.png', size: 88, left: 95, top: -2 },
  { src: '/design/koott/care-2.png', size: 102, left: 37, top: -11 },
  { src: '/design/koott/whatsapp-badge.svg', size: 33, left: 144.5, top: 41.5 },
  { src: '/design/koott/whatsapp-glyph.svg', size: 15.5, left: 153.25, top: 50.25 },
];

/** The design's own writing of the national line; the number is lib/contact's. */
const TELE_MANAS = '1-800-891-4416';

export default function Help() {
  const router = useRouter();
  return (
    <Screen name="help" onBack={() => goBack(router, '/profile')}>
      <h1 className={styles.srOnly}>Help and care team</h1>
      <div className={styles.grid}>
        <section className={styles.person} aria-labelledby="help-person">
          <span className={styles.watermark} aria-hidden="true">
            <Image src="/design/koott/help-watermark.svg" alt="" width={414} height={284} style={{ width: 413.905, height: 283.793, maxWidth: 'none' }} unoptimized />
          </span>
          <span className={styles.faces} aria-hidden="true">
            {FACES.map(({ src, size, left, top }) => (
              <Image key={src} src={src} alt="" width={size} height={size} style={{ left, top, width: size, height: size, maxWidth: 'none' }} unoptimized />
            ))}
          </span>
          <div className={styles.personText}>
            <h2 id="help-person" className={styles.personTitle}>Talk to a person</h2>
            <p className={styles.personLine}>Our care team is on WhatsApp</p>
          </div>
          <MainButton href={whatsappUrl('Hi Koott, I need some help with my account.')} external className={styles.chat} onClick={trackWhatsApp}>Chat with us</MainButton>
        </section>

        <section className={styles.quick} aria-labelledby="help-quick">
          <h2 id="help-quick" className={styles.quickTitle}>Quick help</h2>
          <div className={`${screen.card} ${styles.rows}`}>
            {QUICK.map(({ icon, label, href, text }) => {
              const inner = <><Icon name={icon} size={20} tone="current" /><span>{label}</span><SizedIcon name="chevron-right" size={17} /></>;
              return href
                ? <Link key={label} href={href} className={screen.row}>{inner}</Link>
                : <a key={label} href={whatsappUrl(text)} target="_blank" rel="noopener noreferrer" className={screen.row} onClick={trackWhatsApp}>{inner}</a>;
            })}
          </div>
        </section>

        <div className={styles.reach}>
          <a href={SUPPORT_TEL} className={styles.reachOne} onClick={trackCall}><Icon name="phone" size={20} tone="current" />Call us<span className={styles.srOnly}>{` on ${SUPPORT_PHONE_INTL}`}</span></a>
          <a href={SUPPORT_MAILTO} className={styles.reachOne} onClick={trackEmail}><Icon name="mail-01" size={20} tone="current" />Email us<span className={styles.srOnly}>{` at ${SUPPORT_EMAIL}`}</span></a>
        </div>

        <p className={styles.emergency}>
          In an emergency, call Tele MANAS on <a href={TELE_MANAS_TEL}>{TELE_MANAS}</a>. It’s free, day and night.
        </p>
      </div>
    </Screen>
  );
}
