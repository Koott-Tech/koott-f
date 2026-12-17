import StaffNotFound from '@/components/errors/StaffNotFound';

// Story 16.1, requirement 6: the staff not-found block on its own (no shell under
// /tasks), never the public 404.
export const metadata = { title: 'Page Not Found - Koott' };

export default function TasksNotFound() {
  return <StaffNotFound standalone />;
}
