'use client';

/**
 * Help and care team (/profile/help; Figma 10947:10770, 31 Dec). Every Help pill opens it.
 *
 *   Talk to a person   the care team on WhatsApp
 *   Quick help         a session that can't be joined and a therapist who doesn't feel right
 *                      go to WhatsApp with the words begun; a change goes to My sessions;
 *                      payments and refunds to /profile/payments
 *   phone, email       from lib/contact, and the national Tele MANAS line
 */

import { SizedIcon } from '@/components/composites/SessionCard';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { trackCall, trackEmail, trackWhatsApp } from '@/components/site/WhatsAppButton';
import { Icon } from '@/components/primitives/Icon';
import { goBack } from '@/lib/clientJourney';
import { SUPPORT_EMAIL, SUPPORT_MAILTO, SUPPORT_PHONE_INTL, SUPPORT_TEL, TELE_MANAS_TEL, whatsappUrl } from '@/lib/contact';
import { Art, MainButton, Screen, screenStyles as screen } from './Screen';
import styles from './Help.module.css';

const QUICK = [
  { icon: 'video-recorder', label: 'I can’t join my session', text: 'Hi Koott, I can’t join my session.' },
  { icon: 'clock-refresh', label: 'Change or cancel a session', href: '/profile/sessions' },
  { icon: 'receipt', label: 'Payments and refunds', href: '/profile/payments' },
  { icon: 'user-01', label: 'It didn’t feel right with my therapist', text: 'Hi Koott, it didn’t feel right with my therapist.' },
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
          <div className={styles.personHead}>
            <div>
              <h2 id="help-person" className={styles.personTitle}>Talk to a person</h2>
              <p className={styles.personText}>Our care team replies on WhatsApp.</p>
            </div>
            <Art name="help" size={92} />
          </div>
          <MainButton href={whatsappUrl('Hi Koott, I need some help with my account.')} external icon="message-circle-01" onClick={trackWhatsApp}>Chat on WhatsApp</MainButton>
        </section>

        <section className={styles.quick} aria-labelledby="help-quick">
          <h2 id="help-quick" className={styles.quickTitle}>Quick help</h2>
          <div className={screen.card}>
            {QUICK.map(({ icon, label, href, text }) => {
              const inner = <><Icon name={icon} size={20} tone="current" /><span>{label}</span><SizedIcon name="chevron-right" size={17} /></>;
              return href
                ? <Link key={label} href={href} className={screen.row}>{inner}</Link>
                : <a key={label} href={whatsappUrl(text)} target="_blank" rel="noopener noreferrer" className={screen.row} onClick={trackWhatsApp}>{inner}</a>;
            })}
          </div>
        </section>

        <div className={screen.card}>
          <a href={SUPPORT_TEL} className={screen.row} onClick={trackCall}><Icon name="phone" size={20} tone="current" /><span>{SUPPORT_PHONE_INTL}</span></a>
          <a href={SUPPORT_MAILTO} className={screen.row} onClick={trackEmail}><Icon name="mail-01" size={20} tone="current" /><span>{SUPPORT_EMAIL}</span></a>
        </div>

        <p className={styles.emergency}>
          In an emergency, call Tele MANAS on <a href={TELE_MANAS_TEL}>{TELE_MANAS}</a>. It’s free, day and night.
        </p>
      </div>
    </Screen>
  );
}
