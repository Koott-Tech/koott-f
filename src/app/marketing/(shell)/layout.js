// BoardUI with the Koott theme, for the admin redesign; see
// src/styles/board/koott-theme.css for why it is safe on the site.
import '@/styles/board/admin.css';
import AdminShell from '@/components/admin/AdminShell';

// Every /marketing page sits in the admin shell (admin redesign D21, S7.1),
// with the marketing nav from src/lib/admin/nav.js. The shell holds the
// sign-in and role check: marketing, admins and superadmins. A signed-out
// visitor goes to the site's Log In popup and comes back here; other roles go
// to their own dashboard. The API enforces the same roles (koott-b
// routes/marketing.js). /marketing/login sits outside this group, so it
// renders without the shell.
export default function MarketingLayout({ children }) {
  return <AdminShell area="marketing">{children}</AdminShell>;
}
