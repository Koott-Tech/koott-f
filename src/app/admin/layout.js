// BoardUI with the Koott theme, for the admin redesign. Only the admin layouts
// load it; see src/styles/board/koott-theme.css for why it is safe on the site.
import '@/styles/board/admin.css';
import AdminShell from '@/components/admin/AdminShell';

// The shell (src/components/admin/AdminShell.jsx) holds the sidebar, the top
// bar, and the sign-in and role check: admins and superadmins.
export default function AdminLayout({ children }) {
  return <AdminShell area="admin">{children}</AdminShell>;
}
