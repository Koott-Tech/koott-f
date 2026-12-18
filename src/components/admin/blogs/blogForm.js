/**
 * The blog editor's form logic (story 16.3b), free of React so Jest can hold
 * it. Moved verbatim from the old full-page editors (app/admin/blogs/new and
 * [id]/edit) and BlogEditor: the values a new post starts with, what an edit
 * loads, the body a save sends, and the slug, list, image and count rules.
 *
 * `structured_content` (H149): a post's styled blocks, which 6.2's article
 * draws (pull_quote, checklist, tips, disclaimer, and the `cta` marker for the
 * lime band). The editor cannot write them yet: it keeps the array exactly as
 * loaded (the same value, so the saved JSON is byte for byte what came in) and
 * sends it back in its place in the body. A block editor added later is one
 * more panel (BLOG_PANELS) that changes `structured_content` through the
 * editor's onChange like any other field; the payload needs no change.
 */
import { BLOG_CATEGORY_PAGES } from '@/data/blogCategories';

/** A new post, as the old new page started it (the author: the signed-in name). */
export const emptyBlog = (userName = '') => ({
  title: '',
  excerpt: '',
  content: '',
  structured_content: [],
  content_images: [],
  featured_image_url: '',
  author_name: userName,
  status: 'draft',
  tags: [],
  categories: [],
  read_time_minutes: 5,
  slug: '',
  seo_title: '',
  seo_description: '',
  focus_keyword: '',
  meta_keywords: [],
  canonical_url: '',
});

/** A loaded post (GET /blogs/admin/:id) → the form, field for field as the old edit page mapped it. */
export const blogFormValues = (b) => ({
  title: b.title,
  excerpt: b.excerpt,
  content: b.content || '',
  structured_content: b.structured_content || [],
  content_images: b.content_images || [],
  featured_image_url: b.featured_image_url,
  author_name: b.author_name,
  status: b.status,
  tags: b.tags || [],
  categories: b.categories || [],
  meta_keywords: b.meta_keywords || [],
  read_time_minutes: b.read_time_minutes || 5,
  slug: b.slug || '',
  seo_title: b.seo_title || b.title,
  seo_description: b.seo_description || b.excerpt,
  focus_keyword: b.focus_keyword || '',
  canonical_url: b.canonical_url || '',
});

/** The body a save sends: the form, with the body's HTML as the editor holds it now (when it has one). */
export function blogPayload(blog, editorContent) {
  const payload = { ...blog };
  if (editorContent != null) payload.content = editorContent;
  return payload;
}

/** The statuses, in the old select's order. */
export const BLOG_STATUSES = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
];

/** The words on the editor's status chip. */
export const statusLabel = (status) => (status === 'published' ? 'Published' : status === 'archived' ? 'Archived' : 'Draft');

/** The settings column's panels, in order (a later block editor adds one here: H149). */
export const BLOG_PANELS = [
  { id: 'settings', label: 'Settings' },
  { id: 'seo', label: 'SEO' },
];

/** The slug a title suggests (shown until one is typed; not sent unless typed, as before). */
export const generateSlug = (title) => {
  if (!title) return '';
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
};

/** A typed slug: lower case, letters, digits and single hyphens. */
export const cleanSlug = (value) => String(value ?? '').toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-');

/** A list (tags, categories, meta keywords) with `value` added: trimmed, once, never empty. */
export function addToList(list, value) {
  const v = String(value ?? '').trim();
  const items = list || [];
  return v && !items.includes(v) ? [...items, v] : items;
}

/** A list without `value`. */
export const removeFromList = (list, value) => (list || []).filter((x) => x !== value);

/** The featured image's checks, before it uploads: an error message, or null. */
export const IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export function imageProblem(file) {
  if (!IMAGE_TYPES.includes(file.type)) return 'Please select a valid image file (JPEG, PNG, WebP, or GIF)';
  if (file.size > MAX_IMAGE_BYTES) return 'File size must be less than 5MB';
  return null;
}

/** What the featured image's file picker accepts (the old picker's list). */
export const ACCEPT_IMAGE = 'image/jpeg,image/jpg,image/png,image/webp';

/** The first picture of a body-image upload's answer, in the shape the rich-text editor reads. */
export function firstUploadedImage(result) {
  const d = result?.data;
  if (result?.success && d) {
    if (d.uploadedImages?.[0]) {
      const first = d.uploadedImages[0];
      return { success: true, data: { imageUrl: first.imageUrl || first.url || first } };
    }
    if (Array.isArray(d) && d[0]) {
      const first = d[0];
      return { success: true, data: { imageUrl: first.imageUrl || first.url || first } };
    }
    if (d?.imageUrl) return result;
    if (typeof d === 'string') return { success: true, data: { imageUrl: d } };
  }
  return result;
}

/** Words in a body (its HTML's text). */
export function wordCount(html) {
  const text = String(html ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return text ? text.split(/\s+/).length : 0;
}

/** Minutes to read at 200 words a minute, at least 1. */
export const readingTime = (words) => Math.max(1, Math.ceil((words || 0) / 200));

/** The Google preview's lines and counts (title 30–60 and description 120–160 count as good). */
export function seoPreview(blog, displaySlug) {
  const title = blog.seo_title || blog.title || '';
  const description = blog.seo_description || blog.excerpt || '';
  return {
    url: displaySlug ? `www.example.com/blog/${displaySlug}` : '…',
    title: (blog.seo_title || blog.title || 'Your title').slice(0, 60),
    description: (blog.seo_description || blog.excerpt || 'Meta description…').slice(0, 160),
    titleLength: title.length,
    titleGood: title.length <= 60 && title.length >= 30,
    descriptionLength: description.length,
    descriptionGood: description.length <= 160 && description.length >= 120,
  };
}

/**
 * The categories the Category field suggests (its datalist): the labels of the
 * site's category pages (data/blogCategories.js, generated from koott.in's
 * /blog/categories/*), the names the blog matches a post's categories against
 * (case-insensitively). Each name once (the first spelling of names that
 * differ only by case or spacing), in the file's order. Suggestions only: any
 * name can still be typed.
 *
 * H153: the editor referred to a BLOG_CATEGORIES constant it never imported, so
 * opening its settings threw. That constant (data/blogSampleData.js, deleted in
 * 6.2) held four sample names for the old listing's sample mode, not the live
 * site's categories.
 */
export function categorySuggestions(pages = BLOG_CATEGORY_PAGES) {
  const seen = new Set();
  const out = [];
  for (const page of pages || []) {
    const label = String(page?.label ?? '').replace(/\s+/g, ' ').trim();
    const key = label.toLowerCase();
    if (!label || seen.has(key)) continue;
    seen.add(key);
    out.push(label);
  }
  return out;
}

export const BLOG_CATEGORY_SUGGESTIONS = categorySuggestions();
