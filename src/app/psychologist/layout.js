// BoardUI with the Koott theme: the staff stylesheet, imported once per portal by
// its layout (story 16.1, CM-21); see src/styles/board/koott-theme.css for why it
// is safe on the site.
import '@/styles/board/admin.css';
import AdminShell from '@/components/admin/AdminShell';

// /psychologist (the therapist's dashboard) sits in the staff shell (story 16.1,
// PG-07), with the therapist's five-item menu from src/lib/admin/nav.js and the
// urgent safety button in the top bar. The shell holds the sign-in and role check
// (PORTAL_ROLES: psychologists and superadmins).
export default function PsychologistLayout({ children }) {
  return <AdminShell area="psychologist">{children}</AdminShell>;
}
