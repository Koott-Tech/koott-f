'use client';

import BlogEditorPage from '@/components/admin/blogs/BlogEditorPage';

// A new blog post (story 16.3b): the editor lives in
// src/components/admin/blogs/BlogEditorPage.jsx, beside the blogs list.
// /marketing/blogs/new re-exports this page.
export default function NewBlogPage() {
  return <BlogEditorPage />;
}
