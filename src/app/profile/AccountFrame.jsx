import { ClientPageShell } from '@/components/site/PageShell/ClientPageShell';
import ProfileShell from './ProfileShell';

/**
 * An account screen's site frame (story 2.1, requirements 11 and 12). Each
 * /profile page or segment layout wears it and says what it needs, so no path
 * list decides:
 *
 *   <AccountFrame wide>…</AccountFrame>                       Account, My sessions: the page draws its own back bar or hero below 768
 *   <AccountFrame>…</AccountFrame>                            Payments, Refunds
 *   <AccountFrame backBar={{ title: 'Receipts', backHref: '/profile' }}>…</AccountFrame>
 *                                                             PageShell's BackBar below 768
 *
 * The solid header shows from 768 only; no footer (account screens never show
 * it); the WhatsApp button stays. ProfileShell (the sign-in guard and the 63px
 * room for the fixed header from 768) sits inside `<main>`, as it sat in the
 * content area before. ClientPageShell (story 2.2): /profile's page is a client
 * component, and the frame here has no footer.
 */
export default function AccountFrame({ wide = false, backBar = null, children }) {
  return (
    <ClientPageShell phoneHeader={false} backBar={backBar} footer={false}>
      <ProfileShell wide={wide}>{children}</ProfileShell>
    </ClientPageShell>
  );
}
