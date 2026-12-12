import clsx from 'clsx';
import Link from 'next/link';
import { Icon } from '@/components/primitives/Icon';
import { CANCELLATION_RULE } from '@/lib/policy';
import { SUPPORT_EMAIL, SUPPORT_MAILTO, SUPPORT_PHONE, SUPPORT_TEL } from '@/lib/contact';
import { CHAT_WITH_US } from '../links';
import { WhatsAppGlyph, whatsappChatUrl } from '../whatsapp';
import { DEFAULT_CONTENT } from './footerContent';
import { FOOTER_PROMISE, MARKS } from './footerLinks';
import styles from './SiteFooter.module.css';

/* The live footer's social marks (KoottFooter), in the text colour. */
const SOCIAL_PATHS = {
  instagram: (
    <>
      <path d="M5.66667 2.26855H11.3333C13.2893 2.26855 14.875 3.85421 14.875 5.81022V11.4769C14.875 13.4329 13.2893 15.0186 11.3333 15.0186H5.66667C3.71066 15.0186 2.125 13.4329 2.125 11.4769V5.81022C2.125 3.85421 3.71066 2.26855 5.66667 2.26855Z" strokeWidth="1.2" stroke="currentColor" />
      <path d="M11.3346 8.64388C11.3346 10.2087 10.0661 11.4772 8.5013 11.4772C6.9365 11.4772 5.66797 10.2087 5.66797 8.64388C5.66797 7.07907 6.9365 5.81055 8.5013 5.81055C10.0661 5.81055 11.3346 7.07907 11.3346 8.64388Z" strokeWidth="1.2" stroke="currentColor" />
      <path d="M12.1815 5.739C12.6118 5.739 12.9607 5.39015 12.9607 4.95983C12.9607 4.52951 12.6118 4.18066 12.1815 4.18066C11.7512 4.18066 11.4023 4.52951 11.4023 4.95983C11.4023 5.39015 11.7512 5.739 12.1815 5.739Z" fill="currentColor" />
    </>
  ),
  facebook: (
    <path d="M9.56198 15.0189V9.35221H11.4745L11.7578 7.15638H9.56198V5.73971C9.56198 5.10221 9.73906 4.67721 10.6599 4.67721H11.8286V2.69388C11.6161 2.69388 10.9078 2.62305 10.1286 2.62305C8.42865 2.62305 7.29531 3.65013 7.29531 5.52721V7.15638H5.38281V9.35221H7.29531V15.0189H9.56198Z" fill="currentColor" />
  ),
  youtube: (
    <path d="M15.2982 5.24388C15.217 4.94745 15.0599 4.67728 14.8426 4.45994C14.6253 4.2426 14.3551 4.08557 14.0587 4.0043C12.9253 3.68555 8.49825 3.68555 8.49825 3.68555C8.49825 3.68555 4.07116 3.68555 2.93783 4.0043C2.6414 4.08557 2.37123 4.2426 2.15389 4.45994C1.93655 4.67728 1.77952 4.94745 1.69825 5.24388C1.4988 6.366 1.40395 7.50422 1.41491 8.64388C1.40395 9.78354 1.4988 10.9218 1.69825 12.0439C1.77952 12.3403 1.93655 12.6105 2.15389 12.8278C2.37123 13.0452 2.6414 13.2022 2.93783 13.2835C4.07116 13.6022 8.49825 13.6022 8.49825 13.6022C8.49825 13.6022 12.9253 13.6022 14.0587 13.2835C14.3551 13.2022 14.6253 13.0452 14.8426 12.8278C15.0599 12.6105 15.217 12.3403 15.2982 12.0439C15.4977 10.9218 15.5925 9.78354 15.5816 8.64388C15.5925 7.50422 15.4977 6.366 15.2982 5.24388ZM7.08158 10.7689V6.51888L10.7649 8.64388L7.08158 10.7689Z" fill="currentColor" />
  ),
  linkedin: (
    <path d="M4.91672 6.16439H2.76339V15.0186H4.91672V6.16439ZM3.84005 2.26855C3.50848 2.26855 3.19048 2.40027 2.95602 2.63473C2.72156 2.86919 2.58984 3.18719 2.58984 3.51876C2.58984 3.85034 2.72156 4.16833 2.95602 4.40279C3.19048 4.63725 3.50848 4.76897 3.84005 4.76897C4.17163 4.76897 4.48962 4.63725 4.72408 4.40279C4.95854 4.16833 5.09026 3.85034 5.09026 3.51876C5.09026 3.18719 4.95854 2.86919 4.72408 2.63473C4.48962 2.40027 4.17163 2.26855 3.84005 2.26855ZM14.8759 15.0186H12.7296V10.6977C12.7296 9.67064 12.7084 8.34605 11.2988 8.34605C9.86089 8.34605 9.6413 9.46522 9.6413 10.6198V15.0186H7.50922V6.16439H9.56339V7.36855H9.5988C9.80536 7.01613 10.1033 6.72609 10.4612 6.52908C10.819 6.33208 11.2235 6.23544 11.6317 6.24939C13.8134 6.24939 14.8759 7.65189 14.8759 10.2019V15.0186Z" fill="currentColor" />
  ),
};

/** A column heading: a heading for assistive tech, drawn as an overline (never h1; not an <h*>, so the legacy layer's heading sizes never reach it). */
function Heading({ level = 2, className, children }) {
  return <div role="heading" aria-level={level} className={className}>{children}</div>;
}

/** A Koott page through next/link; the sitemap (a file) and https: addresses as plain links. Labels are text only. */
function LinkList({ links, className }) {
  return (
    <ul className={clsx(styles.list, className)}>
      {links.map((l, i) => (
        <li key={`${i}-${l.label}-${l.href}`}>
          {l.kind === 'page' ? (
            <Link href={l.href} className={styles.link}>{l.label}</Link>
          ) : l.kind === 'external' ? (
            <a href={l.href} className={styles.link} rel="noopener noreferrer">{l.label}</a>
          ) : (
            <a href={l.href} className={styles.link}>{l.label}</a>
          )}
        </li>
      ))}
    </ul>
  );
}

function Column({ title, children, className }) {
  return (
    <div className={clsx(styles.column, className)}>
      <Heading className={styles.heading}>{title}</Heading>
      {children}
    </div>
  );
}

/**
 * The site footer's view (story 2.1, requirement 4; story 2.2, requirement 5; EXPERIENCE › Site chrome; DESIGN
 * › site-footer; catalogue tpl-footer). On `surface-brand-dark`: the logo and
 * the one-line promise with phone, email and Chat with us (all from
 * lib/contact) and the socials; then four columns, Find help (Experts,
 * Conditions, Services), Koott, Support and Legal; then the base row with the
 * copyright, `CANCELLATION_RULE`, the crisis notice, the Tele-MANAS line, the
 * company and address, and the HIPAA and certification marks.
 *
 * A `<footer>` landmark, with no JSON-LD and no h1. Pure: it draws `content`
 * (footerContent's shape; today's footer by default) and holds no state, so the
 * server footer (./SiteFooter, which reads the editor's content), the admin
 * editor's preview and /kit all draw this one component.
 *
 *   <SiteFooterView />                                    today's footer
 *   <SiteFooterView content={footerContent(stored)} />   the editor's content in its places
 */
export function SiteFooterView({ content = DEFAULT_CONTENT, className, overlap = 0 }) {
  const { findHelp, koott, support, legal, socials, copyright, crisis, helpline, company, address } = content;
  // `overlap` (px, story 3.15): the footer reaches up under the page's last block; 0: as before.
  const lap = Number(overlap) > 0 ? Math.round(Number(overlap)) : 0;
  return (
    <footer
      className={clsx(styles.footer, lap && styles.overlap, className)}
      data-site-footer=""
      style={lap ? { '--k-footer-overlap': `${lap}px` } : undefined}
    >
      <div className={styles.inner}>
        <div className={styles.grid}>
          <div className={styles.brand}>
            <Link href="/" className={styles.logo} aria-label="Koott home">
              <img src="/design/footer-logo.svg" alt="" width={118} height={36} style={{ width: 118, height: 36 }} />
            </Link>
            <div className={styles.promise}>{FOOTER_PROMISE}</div>
            <ul className={styles.contact}>
              <li>
                <a href={SUPPORT_TEL} className={styles.pill}>
                  <Icon name="phone" size={16} tone="current" />
                  {SUPPORT_PHONE}
                </a>
              </li>
              <li>
                <a href={SUPPORT_MAILTO} className={styles.pill}>{SUPPORT_EMAIL}</a>
              </li>
              <li>
                <a href={whatsappChatUrl()} className={styles.pill} target="_blank" rel="noopener noreferrer">
                  <WhatsAppGlyph size={16} />
                  {CHAT_WITH_US}
                </a>
              </li>
            </ul>
            <ul className={styles.socials}>
              {socials.map((s, i) => (
                <li key={`${i}-${s.icon}`}>
                  <a href={s.href} className={styles.social} aria-label={s.label} target="_blank" rel="noopener noreferrer">
                    <svg viewBox="0 0 17 17" width="18" height="18" fill="none" aria-hidden="true" focusable="false">
                      {SOCIAL_PATHS[s.icon]}
                    </svg>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <nav className={styles.columns} aria-label="Footer">
            <Column title="Find help" className={styles.findHelp}>
              <div className={styles.groups}>
                {findHelp.map((g, i) => (
                  <div key={`${i}-${g.title}`} className={styles.group}>
                    <Heading level={3} className={styles.groupTitle}>{g.title}</Heading>
                    <LinkList links={g.links} />
                  </div>
                ))}
              </div>
            </Column>
            <Column title="Koott"><LinkList links={koott} /></Column>
            <Column title="Support"><LinkList links={support} /></Column>
            <Column title="Legal"><LinkList links={legal} /></Column>
          </nav>
        </div>

        <div className={styles.base}>
          <div className={styles.baseRow}>
            <span>{copyright}</span>
            <span>{CANCELLATION_RULE}</span>
          </div>
          <div className={styles.notice}>{crisis}</div>
          <div className={styles.notice}>{helpline}</div>
          <div className={styles.baseRow}>
            <span>{company}, {address.join(', ')}</span>
            <ul className={styles.marks}>
              {MARKS.map((m) => (
                <li key={m.label} className={styles.mark}>
                  <Icon name={m.icon} size={16} tone="current" />
                  {m.label}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default SiteFooterView;
