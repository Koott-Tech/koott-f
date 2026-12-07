import { Suspense } from 'react';
import BlogsPage from '@/components/admin/blogs/BlogsPage';

// Shared with Admin - one page, not a copy (plans/Koott dashboards and tasks
// plan): the same Blogs list as /admin/blogs (admin redesign Phase 5).
// Marketing may call every action on it (allowRoles('marketing')); New and
// Edit open /marketing/blogs/new and /marketing/blogs/:id/edit.
// It reads the URL, hence Suspense; it wraps itself in its own BoardRoot.
export const metadata = { title: 'Blog' };

export default function MarketingBlogsPage() {
  return (
    <Suspense fallback={null}>
      <BlogsPage />
    </Suspense>
  );
}
