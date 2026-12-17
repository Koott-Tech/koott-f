import '@/styles/board/admin.css';

// Story 16.1, requirement 6: /tasks has no shell (only /tasks/open, the task-email
// link, which this group leaves alone). Unknown addresses under it show the staff
// not-found block on its own, so this group loads BoardUI's sheet for it.
export default function TasksUnknownLayout({ children }) {
  return children;
}
