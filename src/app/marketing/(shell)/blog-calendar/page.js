import { Suspense } from 'react';
import BlogCalendarPage from '@/components/admin/blogCalendar/BlogCalendarPage';

// /marketing/blog-calendar (admin redesign S7.3): a kit page from
// src/components/admin/blogCalendar/ (PARITY.md there maps the old page).
// Marketing has it under Content; admins under their Marketing group. It
// reads the URL (?view=, ?month=), hence Suspense.
export const metadata = { title: 'Blog calendar' };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <BlogCalendarPage />
    </Suspense>
  );
}
