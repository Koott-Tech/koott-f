import clsx from 'clsx';
import { BackBar } from '@/components/composites/BackBar';
import { SiteHeader } from '../SiteHeader';
import { WhatsAppButton } from '../WhatsAppButton';
import styles from './PageShell.module.css';

/** Desktop widths: reading 720, app 1100, marketing 1200; none keeps the page's own. */
export const FRAMES = ['reading', 'app', 'marketing', 'none'];
/** The header a route asks for; none when the page draws its own. */
export const HEADERS = ['solid', 'transparent', 'none'];

/**
 * The side padding `src/components/ConditionalPadding.jsx` would give a route
 * that is not full width. In fact it gives none: its full-width list holds '/',
 * which every path starts with, so every route renders full width today, and
 * `frame="none"` leaves `<main>` bare by default (groups B and C). Kept for
 * `legacyPadding`, in case a page wants these gutters (a unit test reads
 * ConditionalPadding to keep the two the same).
 */
export const LEGACY_GUTTERS = 'px-4 sm:px-6 md:px-8 lg:px-12 xl:px-16 2xl:px-24';

/** The `<main>` marker the gate's contentArea() can find. Its value is the frame. */
export const PAGE_SHELL_ATTR = 'data-page-shell';

/**
 * The frame's drawing, shared by PageShell (server: the footer reads the
 * editor's content) and ClientPageShell (client components: today's footer);
 * story 2.2. `footerSlot` is the footer element PageFrame draws when `footer`
 * is on. Routes use PageShell; see it for the props.
 *
 * The site frame for one route (story 2.1, requirement 7; EXPERIENCE › Site
 * frame). A page or a segment layout wraps its content in it and says which
 * frame it wears; no path lists.
 *
 *   // app/faq/page.js (or a segment's layout.js)
 *   <PageShell>{content}</PageShell>                                 solid header, footer, WhatsApp; the page's own width
 *   <PageShell legacyPadding>…</PageShell>                           with ConditionalPadding's (never used) gutters
 *   <PageShell frame="reading">…</PageShell>                         720 column, under the header
 *   <PageShell header="none" footer>…</PageShell>                    the page draws its own top bar (Home, /lp)
 *   <PageShell phoneHeader={false} footer={false}>…</PageShell>      the header from 768 only (account screens)
 *   <PageShell backBar={{ title: 'Receipts', backHref: '/profile' }} footer={false}>…</PageShell>
 *                                                                    a BackBar below 768, the header from 768
 *   <PageShell whatsapp={false}>…</PageShell>                        no WhatsApp button (booking)
 *
 * Draws, in order: the header (fixed, so it keeps no room in the flow, as
 * KoottHeader today), the BackBar (phones, sticky), `<main data-page-shell>`
 * with the content, the footer, the WhatsApp button. With `frame="none"`
 * `<main>` carries no class (ConditionalPadding's gutters with `legacyPadding`)
 * and the page keeps its own top room for the header;
 * any other frame centres its column and keeps the header's 64 itself when the
 * header is solid.
 *
 * Props: `frame` ('none'), `header` ('solid'), `phoneHeader` (true),
 * `backBar` ({ title, backHref, action } or null), `footer` (true),
 * `whatsapp` (true), `legacyPadding` (false; frame none only), `className`
 * (on main). `demo` (the kit page only): the parts stay in the flow, `<main>`
 * becomes a `<div>`, and `demo.session` previews a signed-in frame.
 *
 * It holds no state, so it renders on the server; the header, BackBar and
 * WhatsApp button are client parts inside it.
 */
export function PageFrame({
  frame = 'none',
  header = 'solid',
  phoneHeader = true,
  backBar = null,
  footer = true,
  whatsapp = true,
  legacyPadding = false,
  className,
  demo,
  footerSlot = null,
  children,
}) {
  if (!FRAMES.includes(frame)) throw new Error(`PageShell: frame "${frame}" is not one of ${FRAMES.join(', ')}`);
  if (!HEADERS.includes(header)) throw new Error(`PageShell: header "${header}" is not one of ${HEADERS.join(', ')}`);

  const Content = demo ? 'div' : 'main';
  const headerFromMd = Boolean(backBar) || !phoneHeader;
  const mainClass = frame === 'none'
    ? clsx(legacyPadding && LEGACY_GUTTERS, className)
    : clsx(styles.frame, styles[frame], header === 'solid' && !demo && styles.underHeader, className);

  return (
    <>
      {header !== 'none' ? (
        <SiteHeader
          variant={header}
          position={demo ? 'static' : 'fixed'}
          preview={demo ? demo.session || { kind: 'signed-out' } : undefined}
          className={clsx(headerFromMd && styles.fromMd)}
        />
      ) : null}
      {backBar ? (
        <div className={clsx(styles.backBar, demo && styles.demoBackBar)}>
          <BackBar {...backBar} />
        </div>
      ) : null}
      <Content {...{ [PAGE_SHELL_ATTR]: frame }} className={mainClass || undefined}>
        {children}
      </Content>
      {footer ? footerSlot : null}
      {whatsapp ? <WhatsAppButton position={demo ? 'static' : 'fixed'} className={demo ? styles.demoWhatsApp : undefined} /> : null}
    </>
  );
}

export default PageFrame;
