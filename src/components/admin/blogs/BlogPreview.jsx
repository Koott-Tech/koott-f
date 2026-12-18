'use client';

/**
 * The blog editor's preview (story 16.3b, req 3): the post as the public site
 * will draw it, from the editor's current state (drafts and unsaved edits
 * included), over the whole screen.
 *
 * The page is 6.2's own article (components/features/blog/Article), drawn as
 * the public post page draws it: it sits in PublicPreview, a sibling of the
 * editor's BoardRoot, so no .board-root (its type reset and tokens) and no
 * BoardUI class sits between it and the shell's <main>. Only the bar above it
 * (the words and Close preview) is staff chrome, in its own BoardRoot.
 */

import { useEffect, useRef } from 'react';
import BoardRoot from '@/components/admin/BoardRoot';
import { Button } from '@/components/board/base/buttons/button';
import { Article } from '@/components/features/blog/Article';

/** The public page, as it is: no staff classes, no .board-root. */
export function PublicPreview({ children }) {
  return <div data-public-preview="">{children}</div>;
}

/** The post as the editor holds it now, in the shape the article reads. */
export function previewPost(blog, { content, featuredImagePreview } = {}) {
  return {
    ...blog,
    content: content ?? blog.content,
    featured_image_url: featuredImagePreview || blog.featured_image_url || null,
    created_at: blog.published_at || blog.created_at || new Date().toISOString(),
  };
}

/**
 * Open while `post` is set; Escape or "Close preview" calls onClose. Focus goes
 * to Close preview, and back where it was when the preview closes.
 */
export default function BlogPreview({ post, onClose }) {
  const open = Boolean(post);
  const closeRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const before = document.activeElement;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      if (before instanceof HTMLElement && document.contains(before)) before.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div role="dialog" aria-modal="true" aria-label="Post preview" className="fixed inset-0 z-[300] overflow-y-auto bg-background-full">
      <BoardRoot toaster={false} className="sticky top-0 z-[1]">
        <div className="flex items-center justify-between gap-3 border-b border-separator-border bg-background-full px-4 py-2.5">
          <span className="min-w-0 text-body-medium text-text-primary">
            Preview — how this post will look on the site
            {post.status !== 'published' ? ' · draft, not live yet' : ''}
          </span>
          <Button ref={closeRef} variant="secondary" size="small" className="shrink-0" onClick={onClose}>
            Close preview
          </Button>
        </div>
      </BoardRoot>
      <PublicPreview>
        <Article post={post} />
      </PublicPreview>
    </div>
  );
}
