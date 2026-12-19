/**
 * A blog post on the 12 Dec design (story 6.2 requirement 2, Figma 10312:11462):
 * the cream hero (crumbs, h1, the people), "This article includes", the body
 * with "Key points" after its opening paragraph, the lime "Talk to a
 * psychologist" band, the people's cards, and "Keep reading".
 *
 * Presentational and synchronous, with no hooks, so the page (server) and the
 * staff editor's preview (admin/blogs/BlogPreview, client) draw the same thing from
 * the same post. What the post does not carry is left out: no reviewer chip or
 * card without 6.4's verified_by, no key points without key_points, no contents
 * list under two headings, no "Keep reading" without related posts.
 *
 * Tags (D8): as koott.in, the post's tags follow its text ("Tags", then a pill
 * link to each /blog/tags/<slug>, lib/blog/tags tagsOfPost); none, none drawn.
 *
 *   <Article post={post} related={[card, card]} />
 *
 * `post` is koott-b's GET /blogs/slug/:slug answer (with or without 0042 / 0050).
 */
import { ArticleBody } from '@/components/sections/ArticleBody';
import { ArticleHero } from '@/components/sections/ArticleHero';
import { ArticleToc } from '@/components/sections/ArticleToc';
import { AuthorBioCard } from '@/components/sections/AuthorBioCard';
import { CtaBand } from '@/components/sections/CtaBand';
import { KeyPoints } from '@/components/sections/KeyPoints';
import { PillLink } from '@/components/sections/PillLink';
import { PostList } from '@/components/sections/PostList';
import base from '@/components/templates/ServicePage/ServicePage.module.css';
import { POST_COPY } from '@/data/blogHub';
import { authorOf, bioLine, keyPointsOf, primaryCategory, reviewerOf } from '@/lib/blog/articleFields';
import { bodyOf, splitLead } from '@/lib/blog/blocks';
import { tagsOfPost } from '@/lib/blog/tags';
import { tocFromBlocks, tocFromHtml } from '@/lib/blog/toc';
import { toRows } from './cards';
import { coverFor } from '@/lib/blog/coverFor';
import styles from './Blog.module.css';

/** The body with ids on its h2s, and the contents list. */
function withToc(body) {
  if (body.kind === 'html') {
    const { html, items } = tocFromHtml(body.html);
    return { body: { kind: 'html', html }, items };
  }
  const { blocks, items } = tocFromBlocks(body.blocks);
  return { body: { kind: 'blocks', blocks }, items };
}

const Part = ({ part }) => (part.kind === 'html'
  ? <ArticleBody look="article" html={part.html} />
  : <ArticleBody look="article" blocks={part.blocks} />);

/** A structured body split at its `cta` marker (the lime band goes there), else whole. */
function splitAtCta(part) {
  if (part.kind !== 'blocks') return [part, null];
  const at = part.blocks.findIndex((b) => b?.type === 'cta');
  if (at === -1) return [part, null];
  return [{ kind: 'blocks', blocks: part.blocks.slice(0, at) }, { kind: 'blocks', blocks: part.blocks.slice(at + 1) }];
}

/** The post's tags, each a pill link to its tag page (D8). */
function PostTags({ tags }) {
  if (!tags.length) return null;
  return (
    <nav className={styles.tags} aria-labelledby="post-tags-title">
      <p id="post-tags-title" className={styles.tagsTitle}>{POST_COPY.tags}</p>
      <ul className={styles.tagList}>
        {tags.map((t) => (
          <li key={t.slug}><PillLink href={t.href} tone="outline" size="sm">{t.label}</PillLink></li>
        ))}
      </ul>
    </nav>
  );
}

export function Article({ post, related = [] }) {
  const author = authorOf(post);
  const reviewer = reviewerOf(post);
  const category = primaryCategory(post);
  const points = keyPointsOf(post);
  const { body, items } = withToc(bodyOf(post));
  const { lead, rest } = points.length ? splitLead(body) : { lead: null, rest: body };
  const [before, after] = splitAtCta(rest);
  const crumbs = [{ label: POST_COPY.blog, href: '/blog' }, ...(category ? [{ label: category.label, href: category.href }] : [])];
  const tags = <PostTags tags={tagsOfPost(post)} />;
  const relatedRows = toRows(related).filter((r) => r.slug !== post.slug).slice(0, 2);
  const cta = (
    <CtaBand
      tone="lime"
      title={POST_COPY.ctaTitle}
      text={POST_COPY.ctaText}
      action={{ label: POST_COPY.ctaAction, href: POST_COPY.ctaHref }}
      actionSize="lg"
    />
  );

  return (
    <article className={base.root} data-k-skin="dec12" data-page="blog-post">
      <ArticleHero crumbs={crumbs} title={post.title} author={author} reviewer={reviewer} image={coverFor(post)} />
      {items.length >= 2 ? (
        <div className={`${styles.column} ${styles.toc}`}>
          <ArticleToc items={items} title={POST_COPY.tocTitle} />
        </div>
      ) : null}
      <div className={`${styles.column} ${styles.body}`}>
        {lead ? <Part part={lead} /> : null}
        <KeyPoints points={points} title={POST_COPY.keyPoints} />
        <Part part={before} />
        {after ? null : tags}
      </div>
      {cta}
      {after ? (
        <div className={`${styles.column} ${styles.body}`}>
          <Part part={after} />
          {tags}
        </div>
      ) : null}
      {author || reviewer ? (
        <div className={`${styles.column} ${styles.people} ${after ? '' : styles.afterCta}`}>
          {author ? <AuthorBioCard label={POST_COPY.writtenBy} person={author} line={bioLine(author)} /> : null}
          {reviewer ? <AuthorBioCard label={POST_COPY.verifiedBy} person={reviewer} line={bioLine(reviewer)} /> : null}
        </div>
      ) : null}
      {relatedRows.length ? (
        <section className={styles.related} aria-labelledby="keep-reading-title">
          <div className={`${styles.column} ${styles.relatedInner}`}>
            <h2 id="keep-reading-title" className={styles.heading}>{POST_COPY.related}</h2>
            <PostList look="card" posts={relatedRows} />
          </div>
        </section>
      ) : null}
    </article>
  );
}

export default Article;
