// The signed-in client area (Account, My sessions, payments, refunds). A server
// layout so the area has its own metadata rather than Home's; the guard and the
// shell stay client code in ProfileShell. The root template adds " | Koott".
// Kept out of search: private pages (also disallowed in robots.txt).
import ProfileShell from './ProfileShell';

export const metadata = {
  title: 'My account',
  robots: { index: false, follow: false },
};

export default function ProfileLayout({ children }) {
  return <ProfileShell>{children}</ProfileShell>;
}
