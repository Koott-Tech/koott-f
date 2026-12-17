import { notFound } from 'next/navigation';

// Story 16.1, requirement 6: any address this portal has no page for is the
// portal's own not-found screen (../not-found.js, inside the shell), with a 404.
// The page waits for the confirmed role like any other, so AdminShell also
// calls notFound() on the server for this folder (UNKNOWN_ADDRESS_PARAM in
// src/lib/admin/shell.js names it; NotFoundOnServer): keep the folder name.
export default function UnknownPortalPage() {
  notFound();
}
