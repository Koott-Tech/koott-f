'use client';

import { postHref } from '@/lib/blog/postHref';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RiArrowLeftLine, RiLayoutLeftLine, RiSave3Line, RiSideBarLine, RiEyeLine } from '@remixicon/react';
import BoardRoot from '@/components/admin/BoardRoot';
import { Pill } from '@/components/admin/kit/pageUi';
import { Button, ButtonLink } from '@/components/board/base/buttons/button';
import { Spinner, SpinnerGlyph } from '@/components/board/base/spinner/spinner';
import { toast } from '@/components/board/base/toast/toast';
import { useAuth } from '@/contexts/AuthContext';
import { blogEditorApi } from '@/lib/api/staff';
import { cx } from '@/lib/board/cx';
import { useDashBase } from '@/lib/dashBase';
import BlogEditor from './BlogEditor';
import BlogPreview, { previewPost } from './BlogPreview';
import { blogFormValues, blogPayload, emptyBlog, imageProblem, statusLabel } from './blogForm';

/**
 * A blog post's create and edit screen (story 16.3b), on BoardUI parts in the
 * staff shell. /admin/blogs/new and /admin/blogs/[id]/edit render it;
 * /marketing re-exports those pages, and every link back goes to the
 * person's own dashboard (useDashBase).
 *
 * The calls, the body a save sends (blogForm.js), the checks, words and flow
 * are the old full-page editors'. The editor sits in its own BoardRoot; the
 * preview (6.2's public article) is its sibling, outside any BoardRoot of its
 * own (BlogPreview).
 *
 * Props: id, the post to edit (none for a new post).
 */

const ROLES = ['admin', 'marketing'];
const STATUS_TONE = { published: 'green', archived: 'gray' };
const SpinnerIcon = ({ className }) => <SpinnerGlyph size="sm" className={cx(className, 'text-current')} />;

/** A link in a BoardUI button's look that moves inside the app (Next's client navigation). */
function LinkButton({ href, children, ...props }) {
  const router = useRouter();
  return (
    <ButtonLink
      href={href}
      onClick={(e) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        router.push(href);
      }}
      {...props}
    >
      {children}
    </ButtonLink>
  );
}

const FRAME = 'flex h-[100dvh] min-h-0 flex-col overflow-hidden in-data-[admin-cms-editor]:h-full';

export default function BlogEditorPage({ id }) {
  const isNew = !id;
  const dashBase = useDashBase();
  const listHref = `${dashBase}/blogs`;
  const { user, isAuthenticated, hasAnyRole, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [blog, setBlog] = useState(() => (isNew ? emptyBlog(user?.name || '') : null));
  const [loading, setLoading] = useState(!isNew);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imagePreview, setImagePreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [showSidebar, setShowSidebar] = useState(false);
  const [preview, setPreview] = useState(null);
  const editorRef = useRef(null);
  const allowed = !authLoading && isAuthenticated() && hasAnyRole(ROLES);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated() || !hasAnyRole(ROLES)) {
      router.push('/');
      return;
    }
    if (isNew) return;
    let live = true;
    (async () => {
      try {
        const response = await blogEditorApi.get(id);
        if (!live) return;
        if (!response.ok) {
          if (response.status === 401) {
            router.push('/');
            return;
          }
          toast.error('Blog not found');
          router.push(listHref);
          return;
        }
        const result = await response.json();
        if (!live) return;
        if (!result?.success || !result?.data) {
          toast.error('Blog not found');
          router.push(listHref);
          return;
        }
        setBlog(blogFormValues(result.data));
        if (result.data.featured_image_url) setImagePreview(result.data.featured_image_url);
      } catch {
        if (!live) return;
        toast.error('Failed to load blog');
        router.push(listHref);
      } finally {
        if (live) setLoading(false);
      }
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, id]);

  const uploadFeaturedImage = async (file) => {
    if (!file) return undefined;
    const problem = imageProblem(file);
    if (problem) {
      toast.error(problem);
      return { success: false };
    }
    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('blogTitle', blog?.title || 'untitled');
      const response = await blogEditorApi.uploadImage(formData);
      const result = await response.json();
      if (result.success) {
        setBlog((prev) => ({ ...prev, featured_image_url: result.data.imageUrl }));
        setImagePreview(result.data.imageUrl);
        toast.success('Image uploaded successfully');
        return result;
      }
      toast.error(result.message || 'Failed to upload image');
      return { success: false };
    } catch {
      toast.error('Failed to upload image');
      return { success: false };
    } finally {
      setUploadingImage(false);
    }
  };

  const uploadContentImage = async (formData) => {
    formData.append('blogTitle', blog?.title || 'untitled');
    const response = await blogEditorApi.uploadImages(formData);
    const result = await response.json();
    if (result.success) {
      toast.success('Image uploaded successfully');
      return result;
    }
    toast.error(result.message || 'Failed to upload image');
    return { success: false, error: result.message };
  };

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    if (!blog?.title?.trim()) {
      toast.error('Please enter a title');
      return;
    }
    if (saving) return;
    setSaving(true);
    const failed = isNew ? 'Failed to create blog' : 'Failed to update blog';
    try {
      const payload = blogPayload(blog, editorRef.current?.getContent?.() ?? blog.content);
      const response = isNew ? await blogEditorApi.create(payload) : await blogEditorApi.update(id, payload);
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result?.success) {
        toast.error(result?.message || failed);
        return;
      }
      toast.success(isNew ? 'Blog created successfully' : 'Blog updated successfully');
      router.push(listHref);
    } catch (err) {
      toast.error(err?.message || 'Failed to save blog');
    } finally {
      setSaving(false);
    }
  };

  const openPreview = useCallback(
    (content) => setPreview(previewPost(blog, { content, featuredImagePreview: imagePreview })),
    [blog, imagePreview],
  );
  const closePreview = useCallback(() => setPreview(null), []);

  if (authLoading || loading || (!isNew && !blog)) {
    return (
      <BoardRoot className={cx(FRAME, 'items-center justify-center bg-background-secondary-default')}>
        <div className="flex flex-col items-center gap-4">
          <Spinner size="lg" aria-label="Loading editor" />
          <p className="text-body-regular text-text-secondary">Loading editor...</p>
        </div>
      </BoardRoot>
    );
  }
  if (!allowed || !blog) return null;

  const status = isNew ? null : blog.status;
  return (
    <>
      <BoardRoot className={FRAME}>
        <BlogEditor
          ref={editorRef}
          blog={blog}
          onChange={setBlog}
          onFeaturedImageUpload={uploadFeaturedImage}
          onContentImageUpload={uploadContentImage}
          uploadProgress={uploadingImage}
          defaultAuthorName={user?.name}
          featuredImagePreview={imagePreview}
          showSidebar={showSidebar}
          onPreview={openPreview}
          headerLeft={
            <>
              <LinkButton href={listHref} variant="secondary" size="small" iconOnly leadingIcon={RiArrowLeftLine} aria-label="Back to blogs" title="Back to blogs" />
              <Button
                type="button"
                variant="secondary"
                size="small"
                iconOnly
                leadingIcon={showSidebar ? RiLayoutLeftLine : RiSideBarLine}
                aria-label={showSidebar ? 'Hide sidebar' : 'Show sidebar'}
                title={showSidebar ? 'Hide sidebar' : 'Show sidebar'}
                aria-expanded={showSidebar}
                onClick={() => setShowSidebar((s) => !s)}
              />
              {isNew ? <Pill tone="amber">New Post</Pill> : <Pill tone={STATUS_TONE[status] || 'amber'}>{statusLabel(status)}</Pill>}
            </>
          }
          headerRight={
            <>
              {!isNew && blog.status === 'published' && blog.slug ? (
                <ButtonLink href={postHref(blog.slug)} target="_blank" variant="secondary" size="small" leadingIcon={RiEyeLine}>
                  Preview
                </ButtonLink>
              ) : null}
              {isNew ? (
                <LinkButton href={listHref} variant="secondary" size="small">
                  Cancel
                </LinkButton>
              ) : null}
              <Button type="button" size="small" disabled={saving} leadingIcon={saving ? SpinnerIcon : RiSave3Line} onClick={handleSubmit}>
                {isNew ? (saving ? 'Creating...' : 'Create') : saving ? 'Saving...' : 'Save'}
              </Button>
            </>
          }
        />
      </BoardRoot>
      <BlogPreview post={preview} onClose={closePreview} />
    </>
  );
}
