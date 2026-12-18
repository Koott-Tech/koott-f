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

/** "View more" (and an older "+35 more conditions"): Figma's chip. */
const isMore = (label) => /^\+\s?\d/.test(label) || /^view more$/i.test(label);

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
          <li key={`${i}-${l.label}-${l.href}`} className={l.tag ? styles.tagged : undefined}>
            <FooterLink link={l} className={clsx(styles.link, isMore(l.label) && styles.more)} />
            {l.tag && <span className={styles.tag}>{l.tag}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The sections in Figma's two columns (10641:9805): the link sections share out
 * so the columns are even, About Koott and Links ending the first. Figma's own
 * eight: Experts, Services, About Koott, Links | Locations, Treatment
 * Approaches, Conditions, Resources. From 1024 they run four across.
 */
export function footerColumns(sections, closing) {
  const k = Math.max(0, Math.ceil((sections.length + closing.length) / 2) - closing.length);
  return [[...sections.slice(0, k), ...closing], sections.slice(k)];
}

/** "© Koott 2026": the © in brand olive and the rest in lime, "All Rights Reserved." (if typed) in grey, as Figma colours its line. */
function Copyright({ text }) {
  const m = /^©\s*/.exec(text);
  const rest = m ? text.slice(m[0].length) : text;
  const r = /All Rights Reserved\.?\s*$/i.exec(rest);
  const body = r ? <>{rest.slice(0, r.index)}<span className={styles.copyRights}>{r[0]}</span></> : rest;
  if (!m) return <span className={styles.copyright}>{body}</span>;
  return (
    <span className={styles.copyright}>
      <span className={styles.copyMark}>©</span> {body}
    </span>
  );
}

/**
 * The site footer's view (D1.3; story 2.1, requirement 4; story 2.2, requirement 5),
 * drawn as the 18 Dec Figma's Home footer (10639:9591 → 10641:9783) with the SEO
 * doc's links: a dark green band; headed link sections in two columns (four
 * across from 1024), each heading an uppercase overline over links at 60% white,
 * a Locations link with its lime tag; the clover and the cream wordmark centred;
 * the email and WhatsApp number (lib/contact) on green dots; the round social
 * buttons; the bottom row (copyright, the three extra policies, the company and
 * address: FT1); the crisis notice and the Tele-MANAS line in a forest card; the
 * Malayalam wordmark as a faint watermark.
 *
 * Where the editor's content goes (footerContent's shape):
 *   findHelp groups        one section each, the group title its heading
 *   koott + support pages  "About Koott" (the support list's last link, the sitemap, ends "Links")
 *   legal                  "Links", then the sitemap
 *   policies               the bottom row, after the copyright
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
  const { findHelp, koott, support, legal, policies = [], socials, copyright, crisis, helpline, company, address } = content;
  const supportPages = support.slice(0, -1);
  const sitemap = support[support.length - 1];
  const closing = [
    { title: 'About Koott', links: [...koott, ...supportPages] },
    { title: 'Links', links: sitemap ? [...legal, sitemap] : legal },
  ].filter((sec) => sec.links.length);
  const columns = footerColumns(findHelp.map((g) => ({ title: g.title, links: g.links })), closing);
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
          {columns.map((col, c) => (
            <div key={c} className={styles.col}>
              {col.map((sec, i) => <Section key={`${i}-${sec.title}`} title={sec.title} links={sec.links} />)}
            </div>
          ))}
        </nav>

        <div className={styles.brand}>
          <Link href="/" className={styles.logo} aria-label="Koott home">
            <Logo variant="footer" label="" loading="lazy" />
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
          {policies.length > 0 && (
            <ul className={clsx(styles.legal, styles.policies)} aria-label="Policies">
              {policies.map((l, i) => (
                <li key={`${i}-${l.label}-${l.href}`}><FooterLink link={l} className={clsx(styles.legalLink, styles.underlined)} /></li>
              ))}
            </ul>
          )}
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
