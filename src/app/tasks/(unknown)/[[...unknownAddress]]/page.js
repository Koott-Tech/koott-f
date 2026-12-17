import { notFound } from 'next/navigation';

// Story 16.1, requirement 6: /tasks and any address under it other than
// /tasks/open is the staff not-found screen (../not-found.js), with a 404.
// Synchronous, so nothing streams before notFound().
export default function UnknownTasksPage() {
  notFound();
}
