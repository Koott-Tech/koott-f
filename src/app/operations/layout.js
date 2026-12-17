// BoardUI with the Koott theme: the staff stylesheet, imported once per portal by
// its layout (story 16.1, CM-21); see src/styles/board/koott-theme.css for why it
// is safe on the site.
import '@/styles/board/admin.css';
import AdminShell from '@/components/admin/AdminShell';

// /operations (leads, clients, bookings, sessions, rescheduling, tasks) sits in the
// staff shell (story 16.1, PG-07), with the operations menu from
// src/lib/admin/nav.js and the refund requests button in the top bar. The shell
// holds the sign-in and role check (PORTAL_ROLES: operations, admins and superadmins).
export default function OperationsLayout({ children }) {
  return <AdminShell area="operations">{children}</AdminShell>;
}
