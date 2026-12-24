// The signed-in client area (Account, My sessions, payments, refunds). A server
// layout so the area has its own metadata rather than Home's. The root template
// adds " | Koott". Kept out of search: private pages (also disallowed in
// robots.txt). Each screen wears its own frame and the sign-in guard through
// AccountFrame (story 2.1), in its page or segment layout.
export const metadata = {
  title: 'My account',
  robots: { index: false, follow: false },
};

// Drawn per request, never kept: a kept page carries the address, query and all, of whoever made
// Next draw it anew (e2e/journeys/private-pages.journey.mjs).
export const dynamic = 'force-dynamic';

export default function ProfileLayout({ children }) {
  return children;
}
