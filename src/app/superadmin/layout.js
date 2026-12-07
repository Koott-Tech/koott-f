// BoardUI with the Koott theme, for the admin redesign. Only the admin layouts
// load it; see src/styles/board/koott-theme.css for why it is safe on the site.
import '@/styles/board/admin.css';
import AdminShell from '@/components/admin/AdminShell';

// /superadmin keeps Finance, Psychologist and the superadmin CMS pages; the
// pages it shares with admins are at /admin/* (next.config.js redirects the
// old /superadmin/admin/* URLs). The shell lets superadmins in only.
export default function SuperAdminLayout({ children }) {
  return <AdminShell area="superadmin">{children}</AdminShell>;
}
