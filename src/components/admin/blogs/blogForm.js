/**
 * The blog editor's form logic (story 16.3b), free of React so Jest can hold it.
 */
import { BLOG_CATEGORY_PAGES } from '@/data/blogCategories';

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
