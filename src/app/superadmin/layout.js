// BoardUI with the Koott theme, for the admin redesign. Only the admin layouts
// load it; see src/styles/board/koott-theme.css for why it is safe on the site.
import '@/styles/board/admin.css';
import AdminShell from '@/components/admin/AdminShell';

// /superadmin has no pages of its own left: the shared ones are at /admin/*,
// and Finance and Psychologist are the portals' own /finance/* and
// /psychologist/* (story 16.1, K1); next.config.mjs redirects the old URLs.
// The layout stays for its not-found screen. The shell lets superadmins in only.
export default function SuperAdminLayout({ children }) {
  return <AdminShell area="superadmin">{children}</AdminShell>;
}
