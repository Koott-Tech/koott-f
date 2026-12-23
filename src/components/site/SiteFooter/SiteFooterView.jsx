import clsx from 'clsx';
import Link from 'next/link';
import { Logo } from '@/components/primitives/Logo';
import { SUPPORT_EMAIL, SUPPORT_MAILTO, SUPPORT_PHONE_INTL } from '@/lib/contact';
import { whatsappChatUrl } from '../whatsapp';
import { CookieSettings } from './CookieSettings';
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

/** "View more", "View all locations" (and an older "+35 more conditions"): Figma's chip. */
const isMore = (label) => /^\+\s?\d/.test(label) || /^view (more|all\b)/i.test(label);

/** A tag's colours by its word (Figma 10707:12841 / 12845 / 10712:15092): Live lime, Soon violet, Worldwide warm. */
const tagTone = (tag) => {
  const t = String(tag).toLowerCase();
  if (/soon/.test(t) && !/offline coming/.test(t)) return styles.tagSoon;
  if (/worldwide|online/.test(t)) return styles.tagWorld;
  return null;
};

function Tag({ children }) {
  return <span className={clsx(styles.tag, tagTone(children))}>{children}</span>;
}

/** Figma's Online group (10716:5346): the countries served online, as words (no pages of their own). */
const ONLINE_PLACES = ['India', 'UAE'];

/**
 * One link: a Koott page through next/link; the sitemap (a file) and https: addresses
 * as plain links; a link with no page yet (D11.16) as muted text, no href, aria-disabled.
 */
function FooterLink({ link, className }) {
  if (link.kind === 'disabled') {
    return <span className={clsx(className, styles.disabled)} aria-disabled="true">{link.label}</span>;
  }
  if (link.kind === 'page') return <Link href={link.href} className={className}>{link.label}</Link>;
  if (link.kind === 'external') return <a href={link.href} className={className} rel="noopener noreferrer">{link.label}</a>;
  return <a href={link.href} className={className}>{link.label}</a>;
}

/**
 * Locations as Figma groups it (D11.6; 10707:12835): "Offline", then each city
 * with its tag (Live, Soon); "Online" with its Worldwide tag, India and UAE;
 * then the hub ("View all locations") as the chip. The links are the SEO doc's,
 * unchanged; only the grouping words and the two countries are Figma's.
 */
function LocationsSection({ title, links }) {
  const hub = links.filter((l) => isMore(l.label));
  const cities = links.filter((l) => !isMore(l.label));
  return (
    <div className={styles.section}>
      <Heading className={styles.heading}>{title}</Heading>
      <div className={styles.groups}>
        {cities.length > 0 && (
          <div className={styles.group}>
            <span className={styles.groupTitle}>Offline</span>
            <ul className={styles.list}>
              {cities.map((l, i) => (
                <li key={`${i}-${l.label}-${l.href}`} className={l.tag ? styles.tagged : undefined}>
                  <FooterLink link={l} className={styles.link} />
                  {l.tag && <Tag>{l.tag}</Tag>}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className={styles.group}>
          <span className={clsx(styles.groupTitle, styles.tagged)}>Online <Tag>Worldwide</Tag></span>
          <ul className={styles.list}>
            {ONLINE_PLACES.map((p) => <li key={p}><span className={styles.place}>{p}</span></li>)}
            {hub.map((l, i) => (
              <li key={`${i}-${l.label}-${l.href}`}>
                <FooterLink link={l} className={clsx(styles.link, styles.more)} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function Section({ title, links, cookieSettings }) {
  if (/^locations$/i.test(title)) return <LocationsSection title={title} links={links} />;
  return (
    <div className={styles.section}>
      <Heading className={styles.heading}>{title}</Heading>
      <ul className={styles.list}>
        {links.map((l, i) => (
          <li key={`${i}-${l.label}-${l.href}`} className={l.tag ? styles.tagged : undefined}>
            <FooterLink link={l} className={clsx(styles.link, isMore(l.label) && styles.more)} />
            {l.tag && <Tag>{l.tag}</Tag>}
          </li>
        ))}
        {cookieSettings && <li><CookieSettings className={styles.link} /></li>}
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
 * Locations grouped Offline / Online with Figma's tags (D11.6); the clover and
 * the wordmark centred; the email and WhatsApp number (lib/contact) on green
 * dots; the round social buttons; the crisis notice and the Tele MANAS line in a
 * forest card; then (D11.6, Figma 10707:12731) the copyright centred, with the
 * three extra policies and the company and address (FT1) under it. Figma's
 * faint wordmark layer is empty, so no watermark is drawn.
 *
 * Where the editor's content goes (footerContent's shape):
 *   findHelp groups        one section each, the group title its heading
 *   koott + support pages  "About Koott" (the support list's last link, the sitemap, ends "Links")
 *   legal                  "Links", then the sitemap, then "Cookie settings" (story 6.2: ours, not
 *                          the editor's, so it is there whatever staff publish)
 *   policies               the bottom row, after the copyright
 *   socials, copyright, crisis, helpline, company, address   in their places
 *
 * A `<footer>` landmark, with no JSON-LD and no h1. Pure: it draws `content`
 * (today's footer by default) and holds no state ("Cookie settings" is a small client part), so the server footer
 * (./SiteFooter), the admin editor's preview and /kit all draw this one component.
 *
 *   <SiteFooterView />                                    today's footer
 *   <SiteFooterView content={footerContent(stored)} />   the editor's content in its places
 */
export function SiteFooterView({ content = DEFAULT_CONTENT, className, overlap = 0 }) {
  const { findHelp, koott, support, legal, policies = [], socials, copyright, crisis, helpline, company, address } = content;
  // A policy with no page yet is left out rather than shown as "Soon" (user, 19 Dec);
  // it appears here on its own once its page is live (footerContent marks it 'disabled').
  const livePolicies = policies.filter((l) => l.kind !== 'disabled');
  const supportPages = support.slice(0, -1);
  const sitemap = support[support.length - 1];
  const closing = [
    { title: 'About Koott', links: [...koott, ...supportPages] },
    { title: 'Links', links: sitemap ? [...legal, sitemap] : legal, cookieSettings: true },
  ].filter((sec) => sec.links.length || sec.cookieSettings);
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
              {col.map((sec, i) => <Section key={`${i}-${sec.title}`} {...sec} />)}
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

        <div className={styles.notice}>
          <div className={styles.crisis}>{crisis}</div>
          <div className={styles.helpline}>{helpline}</div>
        </div>

        {/* Figma ends on the copyright, centred (10707:12966). The three extra
            policies and the company line (FT1, the SEO doc's links) follow it, small. */}
        <div className={styles.base}>
          <Copyright text={copyright} />
          {livePolicies.length > 0 && (
            <ul className={clsx(styles.legal, styles.policies)} aria-label="Policies">
              {livePolicies.map((l, i) => (
                <li key={`${i}-${l.label}-${l.href}`} className={l.tag ? styles.tagged : undefined}>
                  <FooterLink link={l} className={clsx(styles.legalLink, l.kind !== 'disabled' && styles.underlined)} />
                  {l.tag && <Tag>{l.tag}</Tag>}
                </li>
              ))}
            </ul>
          )}
          <div className={styles.company}>{company}, {address.join(', ')}</div>
        </div>
      </div>
    </footer>
  );
}

export default SiteFooterView;
