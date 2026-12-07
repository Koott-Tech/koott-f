import { Suspense } from 'react';
import BlogsPage from '@/components/admin/blogs/BlogsPage';

// /admin/blogs (admin redesign Phase 5). The list lives in
// src/components/admin/blogs/: BlogsPage (table, filter panel, saved views,
// the post drawer ?blog=<id>); PARITY.md there maps every action of the old
// inline page. New and Edit go to the full-page editors (blogs/new,
// blogs/[id]/edit), which stay as they were. It reads the URL (filters,
// ?blog=, ?open=), hence Suspense, and wraps itself in its own BoardRoot.
export const metadata = { title: 'Blogs' };

export default function AdminBlogsPage() {
  return (
    <Suspense fallback={null}>
      <BlogsPage />
    </Suspense>
  );
}
