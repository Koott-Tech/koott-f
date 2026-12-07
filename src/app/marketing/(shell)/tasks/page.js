import { Suspense } from 'react';
import TasksPage from '@/components/tasks/TasksPage';

// /marketing/tasks: the same Tasks page as /admin/tasks, in the shell's
// .board-legacy <main> (admin redesign S7.3: kept as it is). The shell's
// top bar holds the one TaskDock.
export const metadata = { title: 'Tasks' };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <TasksPage />
    </Suspense>
  );
}
