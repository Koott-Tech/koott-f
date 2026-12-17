import clsx from 'clsx';
import Link from 'next/link';
import { Logo } from '@/components/primitives/Logo';
import { SUPPORT_EMAIL, SUPPORT_MAILTO, SUPPORT_PHONE_INTL } from '@/lib/contact';
import { whatsappChatUrl } from '../whatsapp';
import { DEFAULT_CONTENT } from './footerContent';
import styles from './SiteFooter.module.css';

/** The round social buttons, Figma's own drawings (public/design/footer/). Instagram is
    drawn as a 20 px glyph on the button's colour; the other three are 62 px circles. */
const SOCIAL_ART = {
  instagram: { src: '/design/footer/instagram.svg', size: 20 },
  facebook: { src: '/design/footer/facebook.svg', size: 62 },
  youtube: { src: '/design/footer/youtube.svg', size: 62 },
  linkedin: { src: '/design/footer/linkedin.svg', size: 62 },
};

/** A section heading: a heading for assistive tech, drawn as Figma's overline (not an <h*>, so the legacy layer's heading sizes never reach it). */
function Heading({ level = 2, className, children }) {
  return <div role="heading" aria-level={level} className={className}>{children}</div>;
}

/** "+35 more conditions": Figma's "+11 more" chip. */
const isMore = (label) => /^\+\s?\d/.test(label);

/** One link: a Koott page through next/link; the sitemap (a file) and https: addresses as plain links. */
function FooterLink({ link, className }) {
  if (link.kind === 'page') return <Link href={link.href} className={className}>{link.label}</Link>;
  if (link.kind === 'external') return <a href={link.href} className={className} rel="noopener noreferrer">{link.label}</a>;
  return <a href={link.href} className={className}>{link.label}</a>;
}

function Section({ title, links }) {
  return (
    <div className={styles.section}>
      <Heading className={styles.heading}>{title}</Heading>
      <ul className={styles.list}>
        {links.map((l, i) => (
          <li key={`${i}-${l.label}-${l.href}`}>
            <FooterLink link={l} className={clsx(styles.link, isMore(l.label) && styles.more)} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** "© Koott 2026": the © in brand olive and the rest in lime, as Figma colours its line. */
function Copyright({ text }) {
  const m = /^©\s*/.exec(text);
  if (!m) return <span className={styles.copyright}>{text}</span>;
  return (
    <span className={styles.copyright}>
      <span className={styles.copyMark}>©</span> {text.slice(m[0].length)}
    </span>
  );
}

/**
 * The site footer's view (story 2.1, requirement 4; story 2.2, requirement 5), drawn
 * as the 12 Dec Figma's Home footer (8077:30608, Figma fidelity 17 Dec): a dark
 * green band; headed link sections two across (four from 1024), each heading an
 * uppercase overline over links at 60% white; the white clover logo centred; the
 * email and WhatsApp number (lib/contact) on green dots; the round social buttons;
 * the copyright; the legal links two across with the sitemap; the company and
 * address (X4); the crisis notice and the Tele-MANAS line in a forest card; the
 * Malayalam wordmark as a faint watermark.
 *
 * Where the editor's content goes (footerContent's shape, unchanged):
 *   findHelp groups        one section each, the group title its heading
 *   koott + support pages  "About Koott" (the support list's last link, the sitemap, joins the legal links)
 *   legal                  the two-across legal links, then the sitemap
 *   socials, copyright, crisis, helpline, company, address   in their places
 *
 * A `<footer>` landmark, with no JSON-LD and no h1. Pure: it draws `content`
 * (today's footer by default) and holds no state, so the server footer
 * (./SiteFooter), the admin editor's preview and /kit all draw this one component.
 *
 *   <SiteFooterView />                                    today's footer
 *   <SiteFooterView content={footerContent(stored)} />   the editor's content in its places
 */
export function SiteFooterView({ content = DEFAULT_CONTENT, className, overlap = 0 }) {
  const { findHelp, koott, support, legal, socials, copyright, crisis, helpline, company, address } = content;
  const supportPages = support.slice(0, -1);
  const sitemap = support[support.length - 1];
  const sections = [
    ...findHelp.map((g) => ({ title: g.title, links: g.links })),
    { title: 'About Koott', links: [...koott, ...supportPages] },
  ];
  // `overlap` (px, story 3.15): the footer reaches up under the page's last block; 0: as before.
  const lap = Number(overlap) > 0 ? Math.round(Number(overlap)) : 0;
  return (
    <footer
      className={clsx(styles.footer, lap && styles.overlap, className)}
      data-site-footer=""
      style={lap ? { '--k-footer-overlap': `${lap}px` } : undefined}
    >
      <div className={styles.inner}>
        <nav className={styles.sections} aria-label="Footer">
          {sections.map((sec, i) => <Section key={`${i}-${sec.title}`} title={sec.title} links={sec.links} />)}
        </nav>

        <div className={styles.brand}>
          <Link href="/" className={styles.logo} aria-label="Koott home">
            <Logo variant="light" size="footer" label="" loading="lazy" />
          </Link>
        </div>

        <ul className={styles.contact}>
          <li>
            <a href={SUPPORT_MAILTO} className={styles.contactLink}>
              <span className={styles.dot} aria-hidden="true">
                <img src="/design/footer/mail.svg" alt="" loading="lazy" width={13} height={13} style={{ width: 13, height: 13 }} />
              </span>
              {SUPPORT_EMAIL}
            </a>
          </li>
          <li>
            <a href={whatsappChatUrl()} className={styles.contactLink} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${SUPPORT_PHONE_INTL}`}>
              <span className={styles.dot} aria-hidden="true">
                <img src="/design/footer/whatsapp.svg" alt="" loading="lazy" width={14} height={14} style={{ width: 14, height: 14 }} />
              </span>
              {SUPPORT_PHONE_INTL}
            </a>
          </li>
        </ul>

        <ul className={styles.socials}>
          {socials.map((s, i) => {
            const art = SOCIAL_ART[s.icon];
            return (
              <li key={`${i}-${s.icon}`}>
                <a href={s.href} className={styles.social} aria-label={s.label} target="_blank" rel="noopener noreferrer">
                  {art && <img src={art.src} alt="" loading="lazy" width={art.size} height={art.size} style={{ width: art.size, height: art.size }} />}
                </a>
              </li>
            );
          })}
        </ul>

        <div className={styles.base}>
          <Copyright text={copyright} />
          <ul className={styles.legal} aria-label="Legal">
            {legal.map((l, i) => (
              <li key={`${i}-${l.label}-${l.href}`}><FooterLink link={l} className={clsx(styles.legalLink, styles.underlined)} /></li>
            ))}
            {sitemap && <li><FooterLink link={sitemap} className={styles.legalLink} /></li>}
          </ul>
          <div className={styles.company}>{company}, {address.join(', ')}</div>
        </div>

        <div className={styles.notice}>
          <div className={styles.crisis}>{crisis}</div>
          <div className={styles.helpline}>{helpline}</div>
        </div>

        <img className={styles.watermark} src="/design/footer/watermark.svg" alt="" loading="lazy" width={206} height={93} style={{ width: 205.97, height: 92.7 }} />
      </div>
    </footer>
  );
}

export default SiteFooterView;
