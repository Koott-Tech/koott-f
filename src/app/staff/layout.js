// BoardUI with the Koott theme: the staff stylesheet, imported once per portal by
// its layout (story 16.1, CM-21); see src/styles/board/koott-theme.css for why it
// is safe on the site.
import '@/styles/board/admin.css';
import AdminShell from '@/components/admin/AdminShell';

// /staff (developers, designers and other team members: tasks, training,
// documents) sits in the staff shell (story 16.1, PG-07), with the staff menu from
// src/lib/admin/nav.js. The shell holds the sign-in and role check (PORTAL_ROLES:
// staff, admins and superadmins).
export default function StaffLayout({ children }) {
  return <AdminShell area="staff">{children}</AdminShell>;
}
