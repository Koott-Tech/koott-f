/**
 * /get-in-touch's body (story 6.1), on the Phase 1 contact mock-up
 * (`contact.html`) with today's words: the "Why people talk?" head, then the
 * ways to reach Koott (ContactChannels: email, phone, WhatsApp, the social
 * links, the book bar) beside the form card (ContactForm). One column on
 * phones; .8fr / 1.2fr from 1024. The page's h1 ("Talk to Koott", visually
 * hidden) is the route's.
 */
import { ContactChannels } from '@/components/sections/ContactChannels';
import { SUPPORT_EMAIL, SUPPORT_MAILTO, SUPPORT_PHONE_INTL, SUPPORT_TEL, whatsappUrl } from '@/lib/contact';
import { ContactForm } from './ContactForm';
import styles from './ContactPage.module.css';

/** Today's ways to reach Koott, word for word. The social links are today's (no address yet, held). */
export const CONTACT_ROWS = [
  {
    icon: 'mail',
    title: ['Like to write ?', 'We would love to read!'],
    links: [{ label: SUPPORT_EMAIL, href: SUPPORT_MAILTO }, { label: 'hr@koott.in', href: 'mailto:hr@koott.in' }],
  },
  { icon: 'phone', title: ['Need to talk ?', 'Talk to the team!'], links: [{ label: SUPPORT_PHONE_INTL, href: SUPPORT_TEL }] },
  { icon: 'whatsapp', title: ['Love text ?', 'Lets get connected WhatsApp'], links: [{ label: SUPPORT_PHONE_INTL, href: whatsappUrl() }] },
];
export const CONTACT_SOCIALS = ['Facebook', 'Instagram', 'Twitter', 'LinkedIn'].map((label) => ({ label, href: '#' }));
export const CONTACT_BAR = { text: 'Looking to book a session?', label: 'Book a Therapist', href: '/book-malayali-psychologists' };

export function ContactPage() {
  return (
    <div className={styles.root} data-k-skin="dec12">
      <header className={styles.head}>
        <h2 className={styles.headTitle}>WHY PEOPLE TALK?</h2>
        <p className={styles.lead}>
          We talk to survive, Form social bonds, help others, manage how others perceive and there are definitely more, Let’s talk!
        </p>
      </header>
      <div className={styles.grid}>
        <ContactChannels rows={CONTACT_ROWS} socials={CONTACT_SOCIALS} bar={CONTACT_BAR} />
        <ContactForm />
      </div>
    </div>
  );
}

export default ContactPage;
