/**
 * ContactChannels (sections, story 6.1): the ways to reach Koott, as the
 * Phase 1 contact mock-up draws them (`contact.html`, ContactChannels): a
 * column of rows, each a round icon, a line and its links; an optional row of
 * small round links under them; an optional quiet bar with one button.
 *
 *   <ContactChannels
 *     rows={[{ icon: 'mail', title: 'Like to write ?', links: [{ label: 'care@koott.in', href: 'mailto:care@koott.in' }] }]}
 *     socials={[{ label: 'Facebook', href: '…' }]}
 *     bar={{ text: 'Looking to book a session?', label: 'Book a Therapist', href: '/book-malayali-psychologists' }}
 *   />
 *
 * Icons: mail, phone, whatsapp. `title` may hold line breaks (an array of
 * lines). A server component.
 */
import { Button } from '@/components/primitives/Button';
import { Icon } from '@/components/primitives/Icon';
import { WhatsAppGlyph } from '@/components/site/whatsapp';
import styles from './ContactChannels.module.css';

function MailGlyph() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <rect x="2" y="4" width="20" height="16" rx="3" />
      <path d="m22 7-10 6L2 7" />
    </svg>
  );
}

function Glyph({ icon }) {
  if (icon === 'mail') return <MailGlyph />;
  if (icon === 'whatsapp') return <WhatsAppGlyph size={20} />;
  return <Icon name="phone" size={20} tone="current" />;
}

export function ContactChannels({ rows = [], socials = [], bar, className }) {
  return (
    <div className={[styles.column, className].filter(Boolean).join(' ')}>
      <ul className={styles.rows}>
        {rows.map((row, i) => (
          <li key={`row-${i}`} className={styles.row}>
            <span className={styles.avatar} aria-hidden="true"><Glyph icon={row.icon} /></span>
            <span className={styles.text}>
              <span className={styles.title}>
                {[].concat(row.title).map((line, j) => (j ? [<br key={`br-${j}`} />, line] : line))}
              </span>
              {(row.links || []).map((link) => (
                <a key={link.href} className={styles.link} href={link.href} {...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                  {link.label}
                </a>
              ))}
            </span>
          </li>
        ))}
      </ul>
      {socials.length ? (
        <ul className={styles.socials}>
          {socials.map((s) => (
            <li key={s.label}>
              <a className={styles.social} href={s.href} aria-label={s.label}><span aria-hidden="true">{s.label[0]}</span></a>
            </li>
          ))}
        </ul>
      ) : null}
      {bar ? (
        <div className={styles.bar}>
          <span className={styles.barText}>{bar.text}</span>
          <Button kind="secondary" size="lg" href={bar.href}>{bar.label}</Button>
        </div>
      ) : null}
    </div>
  );
}

export default ContactChannels;
