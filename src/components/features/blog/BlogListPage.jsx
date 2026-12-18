/**
 * One page of a blog list, a category's or a tag's, on the 12 Dec frame (story
 * 6.2 requirement 3): "Blog / {label}", the label and its line, the page's posts
 * as the hub's rows, and the numbered pages. koott.in's scheme (decision U2,
 * story D6.2): 3 posts a page, newest first, `<base>` then `<base>/page/N`, with
 * <link rel="prev|next"> to the neighbours (React hoists them into <head>).
 *
 *   <BlogListPage page="blog-category" base="/blog/categories/adhd" label="ADHD" lead="…"
 *     list={{ items, page, totalPages }} empty="No posts in this category yet." />
 *
 * `list` null is a failed read (the error line with Try again).
 */
import { StateBlock } from '@/components/composites/StateBlock';
import { RetryRead } from '@/components/features/blog/RetryRead';
import { toRows } from '@/components/features/blog/cards';
import styles from '@/components/features/blog/Blog.module.css';
import { Breadcrumb } from '@/components/sections/Breadcrumb';
import { PageHead } from '@/components/sections/PageHead';
import { Pagination } from '@/components/sections/Pagination';
import { PostList } from '@/components/sections/PostList';
import base from '@/components/templates/ServicePage/ServicePage.module.css';
import { BLOG_COPY, POST_COPY } from '@/data/blogHub';
import { pagedHref, prevNext } from '@/lib/blog/page';

export function BlogListPage({ page: dataPage, base: listBase, label, lead, list, empty }) {
  const { prev, next } = list ? prevNext(listBase, list.page, list.totalPages) : { prev: null, next: null };
  return (
    <div className={base.root} data-k-skin="dec12" data-page={dataPage}>
      {prev ? <link rel="prev" href={prev} /> : null}
      {next ? <link rel="next" href={next} /> : null}
      <h1 className={styles.visuallyHidden}>{BLOG_COPY.h1}</h1>
      <div className={`${styles.column} ${styles.listHead}`}>
        <Breadcrumb items={[{ label: POST_COPY.blog, href: '/blog' }, { label }]} />
        <PageHead headingLevel={2} title={label} lead={lead} />
      </div>
      <div className={`${styles.column} ${styles.listBody}`}>
        {!list ? <RetryRead />
          : list.items.length ? <PostList posts={toRows(list.items)} />
            : <StateBlock state="empty" empty={{ icon: 'file-06', text: empty }} />}
        {list && list.totalPages > 1 ? (
          <div className={styles.pagination}>
            <Pagination current={list.page} total={list.totalPages} hrefFor={(n) => pagedHref(listBase, n)} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default BlogListPage;
