import { SiteFooterView } from '../SiteFooter/SiteFooterView';
import { PageFrame } from './PageFrame';

/**
 * PageShell for client components (story 2.2): the same frame and props, with
 * today's footer (SiteFooterView's default content), because a client component
 * can't read the editor's content on the server. Used where a 'use client'
 * module draws a frame: app/error.js, profile/error.js, AccountFrame (no
 * footer) and /kit.
 *
 *   <ClientPageShell footer={false}>…</ClientPageShell>
 */
export function ClientPageShell(props) {
  return <PageFrame {...props} footerSlot={<SiteFooterView />} />;
}

export default ClientPageShell;
