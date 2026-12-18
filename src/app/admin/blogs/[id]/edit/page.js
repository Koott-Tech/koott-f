'use client';

import { use } from 'react';
import BlogEditorPage from '@/components/admin/blogs/BlogEditorPage';

// Edit a blog post (story 16.3b): the editor lives in
// src/components/admin/blogs/BlogEditorPage.jsx, beside the blogs list.
// /marketing/blogs/[id]/edit re-exports this page.
export default function EditBlogPage(props) {
  const params = use(props.params);
  return <BlogEditorPage id={params?.id} />;
}
