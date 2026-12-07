import { Suspense } from 'react';
import BlogsPage from '@/components/admin/blogs/BlogsPage';
// The Marketing layout doesn't load BoardUI's sheet, so this route does. It is
// safe on the rest of the site; see src/styles/board/koott-theme.css.
import '@/styles/board/admin.css';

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
