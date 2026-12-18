/**
 * Story 16.3d req 2: the event page editor's data, moved from the old app
 * pages. A loaded page saved without a change sends back what it loaded (the
 * fixture's richest page merges to itself), and a new page's body follows
 * the title until its fields are typed over. e2e/events-editor-calls.spec.mjs
 * checks the same bodies through the screens.
 */
import fixture from '../../../../../../e2e/support/fixtures/editors/events.json';
import { mergeWorkshopEventCms } from '@/data/workshopEventPageCms';
import {
  EMPTY_NEW_PAGE,
  createPayload,
  createProblem,
  editFormFrom,
  previewProps,
  slugify,
  updatePayload,
  withMaterial,
  withTitle,
  withoutMaterial,
} from '../eventPageForm';

const { create: NEW_PAGE, record: RICH } = fixture;

describe('an edit', () => {
  it('the richest page merges to itself', () => {
    expect(mergeWorkshopEventCms(RICH.cms_data)).toEqual(RICH.cms_data);
  });

  it('load → payload sends back what was loaded, field by field', () => {
    expect(updatePayload(editFormFrom(RICH))).toEqual({
      status: RICH.status,
      seo_title: RICH.seo_title,
      seo_description: RICH.seo_description,
      canonical_url: RICH.canonical_url,
      cms_data: RICH.cms_data,
    });
  });

  it('fills the old defaults for a bare row; an empty canonical URL goes as null', () => {
    const form = editFormFrom({ id: 'x', slug: 'x' });
    expect(form).toMatchObject({ status: 'draft', seoTitle: '', seoDescription: '', canonicalUrl: '' });
    expect(form.cms).toEqual(mergeWorkshopEventCms(undefined));
    expect(updatePayload(form).canonical_url).toBeNull();
  });

  it('removes and adds materials as before', () => {
    const cms = RICH.cms_data;
    const fewer = withoutMaterial(cms, 0);
    expect(fewer.materials).toEqual(cms.materials.slice(1));
    expect(cms.materials).toHaveLength(RICH.cms_data.materials.length);
    expect(withMaterial(fewer, 'a.pdf', 'https://x/a.pdf').materials.at(-1)).toEqual({ name: 'a.pdf', url: 'https://x/a.pdf' });
    expect(withMaterial({}, 'a.pdf', 'u').materials).toEqual([{ name: 'a.pdf', url: 'u' }]);
  });

  it('previews the draft with registration off', () => {
    const props = previewProps(RICH, RICH.cms_data);
    expect(props.preview).toBe(true);
    expect(props.url).toBe(`https://www.koott.in/event-details/${RICH.slug}`);
    expect(props.event.title).toBeTruthy();
    expect(typeof props.state).toBe('string');
  });
});

describe('a new page', () => {
  it('slugifies as before', () => {
    expect(slugify(NEW_PAGE.title)).toBe(NEW_PAGE.auto_slug);
    expect(slugify(`  Mum's "Big" Day!  `)).toBe('mums-big-day');
    expect(slugify(null)).toBe('');
  });

  it('a title alone fills the slug and both SEO fields', () => {
    const form = withTitle(EMPTY_NEW_PAGE, NEW_PAGE.title);
    expect(createPayload(form)).toEqual({
      slug: NEW_PAGE.auto_slug,
      status: 'draft',
      seo_title: NEW_PAGE.auto_seo_title,
      seo_description: NEW_PAGE.auto_seo_description,
      canonical_url: `https://www.koott.in/event-details/${NEW_PAGE.auto_slug}`,
      cms_data: {},
    });
    expect(withTitle(form, '')).toMatchObject({ slug: '', seoTitle: '', seoDescription: '' });
  });

  it('typed-over fields stay as typed when the title changes', () => {
    let form = withTitle(EMPTY_NEW_PAGE, NEW_PAGE.title);
    form = {
      ...form,
      slug: NEW_PAGE.slug_typed,
      slugEdited: true,
      status: NEW_PAGE.status,
      seoTitle: NEW_PAGE.seo_title,
      seoTitleEdited: true,
      seoDescription: NEW_PAGE.seo_description,
      seoDescriptionEdited: true,
    };
    form = withTitle(form, `${NEW_PAGE.title} 2027`);
    expect(createPayload(form)).toEqual({
      slug: NEW_PAGE.slug,
      status: NEW_PAGE.status,
      seo_title: NEW_PAGE.seo_title,
      seo_description: NEW_PAGE.seo_description,
      canonical_url: `https://www.koott.in/event-details/${NEW_PAGE.slug}`,
      cms_data: {},
    });
  });

  it('needs a slug', () => {
    expect(createProblem(EMPTY_NEW_PAGE)).toBe('Please enter an event title or slug.');
    expect(createProblem({ ...EMPTY_NEW_PAGE, slug: '   ' })).toBe('Please enter an event title or slug.');
    expect(createProblem({ ...EMPTY_NEW_PAGE, slug: 'a' })).toBeNull();
  });
});
