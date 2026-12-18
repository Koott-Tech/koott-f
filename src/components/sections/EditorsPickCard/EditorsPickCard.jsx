/**
 * EditorsPickCard (sections, story 6.2): the Blog hub's "Editor's pick" (Figma
 * 10312:11119): one post on the cream card, its picture, a white tag pill with
 * its first category, the title, its excerpt and "By {author}, {date}". The
 * whole card is one link.
 *
 *   <EditorsPickCard post={{ slug, title, excerpt, image, tag, author, date }} />
 *
 * Only for a post koott-b flags (6.4's is_editors_pick); the hub hides the
 * section otherwise. Lines the post does not have are left out.
 */
import Link from 'next/link';
import { postHref } from '@/lib/blog/postHref';
import { sizedImg } from '@/lib/imageSize';
import styles from './EditorsPickCard.module.css';

export function EditorsPickCard({ post, headingLevel = 3 }) {
  if (!post?.title) return null;
  const H = `h${headingLevel}`;
  const byline = [post.author ? `By ${post.author}` : null, post.date || null].filter(Boolean).join(', ');
  return (
    <Link href={post.href || postHref(post.slug)} className={styles.card}>
      <span className={styles.media}>
        {post.image ? <img {...sizedImg(post.image, [400, 800, 1200], '(max-width: 767px) 100vw, 50vw')} alt="" loading="lazy" /> : null}
      </span>
      <span className={styles.body}>
        {post.tag ? <span className={styles.tag}>{post.tag}</span> : null}
        <H className={styles.title}>{post.title}</H>
        {post.excerpt ? <span className={styles.excerpt}>{post.excerpt}</span> : null}
        {byline ? <span className={styles.byline}>{byline}</span> : null}
      </span>
    </Link>
  );
}

export default EditorsPickCard;
