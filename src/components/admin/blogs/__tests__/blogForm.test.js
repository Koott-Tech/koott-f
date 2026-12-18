/**
 * Story 16.3b req 2: what the blog editor sends is what it sent before. A
 * post loaded and saved unchanged goes back as it came (structured_content
 * byte for byte: H149's blocks survive an edit the editor cannot make); a new
 * post starts from the old empty form.
 */
import fixture from '../../../../../e2e/support/fixtures/editors/blogs.json';
import {
  BLOG_PANELS,
  addToList,
  blogFormValues,
  blogPayload,
  cleanSlug,
  emptyBlog,
  generateSlug,
  imageProblem,
  readingTime,
  removeFromList,
  wordCount,
} from '../blogForm';

const RICH = fixture.record;
const EDIT_FIELDS = [
  'title', 'excerpt', 'content', 'structured_content', 'content_images', 'featured_image_url', 'author_name',
  'status', 'tags', 'categories', 'meta_keywords', 'read_time_minutes', 'slug', 'seo_title', 'seo_description',
  'focus_keyword', 'canonical_url',
];

describe('blogForm', () => {
  it('loads a post into the old edit form, field for field, in its order', () => {
    const values = blogFormValues(RICH);
    expect(Object.keys(values)).toEqual(EDIT_FIELDS);
    expect(JSON.stringify(values.structured_content)).toBe(JSON.stringify(RICH.structured_content));
  });

  it('saves an unchanged post as it loaded it', () => {
    const sent = blogPayload(blogFormValues(RICH), RICH.content);
    const expected = Object.fromEntries(EDIT_FIELDS.map((k) => [k, RICH[k]]));
    expect(JSON.stringify(sent)).toBe(JSON.stringify(expected));
  });

  it('keeps the form body when the editor has none', () => {
    expect(blogPayload({ title: 'a', content: 'x' }, undefined).content).toBe('x');
    expect(blogPayload({ title: 'a', content: 'x' }, '').content).toBe('');
  });

  it('starts a new post from the old empty form', () => {
    expect(emptyBlog('Asha')).toEqual({
      title: '', excerpt: '', content: '', structured_content: [], content_images: [], featured_image_url: '',
      author_name: 'Asha', status: 'draft', tags: [], categories: [], read_time_minutes: 5, slug: '',
      seo_title: '', seo_description: '', focus_keyword: '', meta_keywords: [], canonical_url: '',
    });
  });

  it('keeps the old slug, list, image and count rules', () => {
    expect(generateSlug('Helping teenagers with exam stress!')).toBe('helping-teenagers-with-exam-stress');
    expect(cleanSlug('My Post--Two!!')).toBe('mypost-two');
    expect(addToList(['a'], ' b ')).toEqual(['a', 'b']);
    expect(addToList(['a'], 'a')).toEqual(['a']);
    expect(removeFromList(['a', 'b'], 'a')).toEqual(['b']);
    expect(imageProblem({ type: 'text/plain', size: 1 })).toBe('Please select a valid image file (JPEG, PNG, WebP, or GIF)');
    expect(imageProblem({ type: 'image/png', size: 6 * 1024 * 1024 })).toBe('File size must be less than 5MB');
    expect(imageProblem({ type: 'image/png', size: 1 })).toBeFalsy();
    expect(wordCount('<p>one two</p><p>three</p>')).toBe(3);
    expect(readingTime(0)).toBeGreaterThanOrEqual(1);
  });

  it('names its panels in one list, so a later panel (H149 blocks) is one entry', () => {
    expect(BLOG_PANELS.map((p) => [p.id, p.label])).toEqual([['settings', 'Settings'], ['seo', 'SEO']]);
  });
});
