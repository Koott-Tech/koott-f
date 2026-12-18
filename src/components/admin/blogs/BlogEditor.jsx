'use client';

import { forwardRef, useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { RiEyeLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { CARD } from '@/components/admin/kit/pageUi';
import { cx } from '@/lib/board/cx';
import { markdownToHtml } from '@/lib/markdownToHtml';
import { normalizeImageUrl } from '@/lib/urlNormalizer';
import BlogSettingsPanel from './BlogSettingsPanel';
import BlogToolbar from './BlogToolbar';
import DocumentStyleEditor, { getDefaultToolbarState } from './DocumentStyleEditor';
import { firstUploadedImage, generateSlug, readingTime, wordCount } from './blogForm';

/**
 * The blog editor (story 16.3b): a bar (the page's own controls, the
 * formatting toolbar, Preview and the page's actions), the settings column
 * when it is shown, and the document (title, excerpt, featured image, the
 * rich-text body on DocumentStyleEditor, word count). BoardUI parts and
 * colours; the fields, words and the post it edits are the old editor's.
 *
 * Props: blog / onChange (the whole post, changed one field at a time),
 * the upload handlers, the featured image's preview, showSidebar,
 * headerLeft / headerRight (the page's controls), and onPreview(post), called
 * with the post as it stands (the body as the editor holds it now).
 * ref.getContent(): the body's HTML.
 */
const BlogEditor = forwardRef(function BlogEditor({
  blog,
  onChange,
  onFeaturedImageUpload,
  onContentImageUpload,
  uploadProgress = false,
  defaultAuthorName = '',
  featuredImagePreview = null,
  showSidebar = false,
  headerLeft = null,
  headerRight = null,
  onPreview,
}, ref) {
  const editorRef = useRef(null);
  const titleRef = useRef(null);
  const [toolbarState, setToolbarState] = useState(() => getDefaultToolbarState());

  // The title is a textarea so a long one wraps; it grows with its text.
  const fitTitle = useCallback(() => {
    const el = titleRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, []);
  useLayoutEffect(() => { fitTitle(); }, [blog.title, fitTitle]);

  useImperativeHandle(ref, () => ({
    getContent: () => editorRef.current?.getContent?.() ?? '',
  }), []);

  const displaySlug = blog.slug || generateSlug(blog.title || '');

  const handleImageUpload = useCallback(async (file) => {
    if (!onContentImageUpload || !file) return { success: false, error: 'No file provided' };
    try {
      const formData = new FormData();
      formData.append('images', file);
      formData.append('blogTitle', blog.title || 'untitled');
      return firstUploadedImage(await onContentImageUpload(formData));
    } catch (e) {
      console.error(e);
      return { success: false, error: e.message };
    }
  }, [onContentImageUpload, blog.title]);

  /* The imported posts are stored in markdown (see lib/markdownToHtml). The
     editor sets innerHTML, so it has to be handed HTML or it shows the raw "##"
     marks — and would save them as literal text. Saving converts the post for
     good; one left alone keeps the format it was imported in. */
  const editorHtml = useMemo(() => markdownToHtml(blog.content || ''), [blog.content]);
  const words = useMemo(() => wordCount(blog.content), [blog.content]);
  const featured = featuredImagePreview || blog.featured_image_url;

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background-secondary-default">
      <header className="shrink-0 border-b border-separator-border bg-background-full">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4">
          <div className="flex min-w-0 items-center gap-2">{headerLeft}</div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {/* Renders the post in the public article design, from the
                editor's current document — drafts included. */}
            <Button
              type="button"
              variant="secondary"
              size="small"
              leadingIcon={RiEyeLine}
              title="Preview in the site's article design"
              onClick={() => onPreview?.(editorRef.current?.getContent?.() ?? blog.content)}
            >
              Preview
            </Button>
            {headerRight}
          </div>
        </div>
        <div className="border-t border-separator-border px-3 py-2 sm:px-4">
          <BlogToolbar editorRef={editorRef} state={toolbarState} />
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {showSidebar ? (
          <BlogSettingsPanel
            blog={blog}
            onChange={onChange}
            displaySlug={displaySlug}
            defaultAuthorName={defaultAuthorName}
            featuredImagePreview={featuredImagePreview}
            uploadProgress={uploadProgress}
            onFeaturedImageUpload={onFeaturedImageUpload}
          />
        ) : null}

        {/* The document scrolls on its own, under the bar. */}
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto px-3 py-4 sm:px-6 sm:py-5">
          <div className={cx(CARD, 'mx-auto w-full max-w-[900px] px-4 py-5 sm:px-8 sm:py-6')}>
            <textarea
              ref={titleRef}
              required
              rows={1}
              className="mb-3 block w-full resize-none overflow-hidden break-words rounded-lg bg-transparent px-2 py-2 text-[1.75rem] font-bold leading-tight text-text-primary outline-none ring-2 ring-transparent placeholder:text-text-placeholder focus:ring-border-focus-ring md:text-[2.25rem]"
              value={blog.title ?? ''}
              onChange={(e) => onChange({ ...blog, title: e.target.value })}
              placeholder="Post title"
              aria-label="Post title"
              spellCheck
            />
            <textarea
              className="mb-6 block w-full resize-none rounded-lg border-b border-separator-border bg-transparent px-2 py-2 text-[1.125rem] leading-relaxed text-text-secondary outline-none ring-2 ring-transparent placeholder:text-text-placeholder focus:ring-border-focus-ring"
              value={blog.excerpt ?? ''}
              onChange={(e) => onChange({ ...blog, excerpt: e.target.value })}
              placeholder="Brief description (excerpt)"
              aria-label="Brief description (excerpt)"
              rows={2}
            />
            {/* Same placement as the public post (below the header, above the body). */}
            {featured ? (
              <div className="mb-8 flex w-full justify-center">
                <div className="w-full max-w-[960px] overflow-hidden rounded-2xl">
                  <img
                    src={normalizeImageUrl(featured || '')}
                    alt={blog.title?.trim() ? blog.title : 'Featured image'}
                    className="block h-auto w-full object-cover"
                  />
                </div>
              </div>
            ) : null}
            <div
              className="-mx-2 rounded-lg px-2 py-1 ring-2 ring-transparent focus-within:ring-border-focus-ring"
              data-blog-cms-editor
            >
              <DocumentStyleEditor
                ref={editorRef}
                content={editorHtml}
                onChange={(html) => onChange({ ...blog, content: html })}
                onImageUpload={handleImageUpload}
                onToolbarStateChange={setToolbarState}
                placeholder="Start writing... Type / for blocks"
                ariaLabel="Post body"
                hideInsertImageBar
                scopeSelector="[data-blog-cms-editor]"
              />
            </div>
            <div className="mt-6 flex gap-4 border-t border-separator-border pt-3 text-caption-1-regular text-text-tertiary">
              <span>{words} words</span>
              <span>~{readingTime(words)} min read</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

export default BlogEditor;
