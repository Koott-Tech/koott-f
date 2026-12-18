/**
 * PostList (sections, story 6.2): blog posts as rows, each one link.
 *
 *   look "row"   the Blog hub's "Latest articles" (Figma 10312:11130): an 84 px
 *                picture (radius 18), the post's first category in the brand
 *                text colour over its title
 *   look "card"  "Keep reading" under a post (Figma 10312:11620): a white card
 *                with an 88 px picture (radius 12) and the title
 *
 *   <PostList posts={[{ slug, title, tag, image, href }]} />
 *   <PostList look="card" posts={…} />
 *   <PostListSkeleton count={4} />     the rows' shapes while posts load
 *
 * `href` defaults to /blog/<slug>. A post without a picture keeps its square,
 * in the quiet surface colour. Drawn nothing without posts.
 */
import Link from 'next/link';
import { postHref } from '@/lib/blog/postHref';
import clsx from 'clsx';
import { sizedImg } from '@/lib/imageSize';
import styles from './PostList.module.css';

export function PostRow({ post, look = 'row' }) {
  const card = look === 'card';
  const size = card ? 88 : 84;
  return (
    <Link href={post.href || postHref(post.slug)} className={card ? styles.card : styles.row}>
      <span className={clsx(styles.thumb, card && styles.thumbCard)}>
        {post.image ? <img {...sizedImg(post.image, [size, size * 2, size * 3], `${size}px`)} alt="" width={size} height={size} loading="lazy" style={{ width: size, height: size }} /> : null}
      </span>
      <span className={styles.text}>
        {!card && post.tag ? <span className={styles.tag}>{post.tag}</span> : null}
        <span className={card ? styles.cardTitle : styles.title}>{post.title}</span>
      </span>
    </Link>
  );
}

export function PostList({ posts = [], look = 'row', className }) {
  if (!posts.length) return null;
  return (
    <ul className={clsx(look === 'card' ? styles.cards : styles.rows, className)}>
      {posts.map((p) => <li key={p.slug}><PostRow post={p} look={look} /></li>)}
    </ul>
  );
}

export function PostListSkeleton({ count = 4 }) {
  return (
    <ul className={styles.rows} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <li key={`s-${i}`} className={styles.row}>
          <span className={clsx(styles.thumb, styles.shimmer)} />
          <span className={styles.text}>
            <span className={clsx(styles.lineShort, styles.shimmer)} />
            <span className={clsx(styles.lineLong, styles.shimmer)} />
          </span>
        </li>
      ))}
    </ul>
  );
}

export default PostList;
