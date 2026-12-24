import LoginPage from '@/components/features/login/LoginPage';

// The full-page login (story 3.4, requirement 8): direct links, and a sign-in link
// (?login=1) opened as the first Koott page in the tab (lib/loginEntry). Not a page
// for search: noindex (decision Q13), left out of the sitemap and of
// e2e/seo/live-urls.json.
export const metadata = {
  title: 'Log in | Koott',
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};

// Drawn per request, never kept: a kept page carries the address, query and all, of whoever made
// Next draw it anew (e2e/journeys/private-pages.journey.mjs).
export const dynamic = 'force-dynamic';

export default function Page() {
  return <LoginPage />;
}
