import { SiteFooter } from '../SiteFooter/SiteFooter';
import { PageFrame } from './PageFrame';

export { FRAMES, HEADERS, LEGACY_GUTTERS, PAGE_SHELL_ATTR } from './PageFrame';

/**
 * The site frame for one route (story 2.1, requirement 7; story 2.2): a page or
 * segment layout wraps its content in it. Props and drawing: PageFrame.
 *
 * Server components only: its footer (SiteFooter) reads what staff published
 * in the "Pages → Footer" editor on the server. A client component (an
 * error.js, AccountFrame, /kit) uses ClientPageShell, which draws today's
 * footer and has no server import.
 *
 *   // app/faq/layout.js
 *   <PageShell>{children}</PageShell>
 */
export function PageShell(props) {
  return <PageFrame {...props} footerSlot={<SiteFooter />} />;
}

export default PageShell;
