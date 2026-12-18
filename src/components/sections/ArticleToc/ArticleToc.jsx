/**
 * ArticleToc (sections, story 6.2): "This article includes" (Figma 10312:11507):
 * the post's h2s as links to their anchors, in the hairline card. lib/blog/toc
 * gives the items and puts the ids on the headings.
 *
 *   <ArticleToc items={[{ id: 'what-is-stress', text: 'What is stress?' }]} />
 *
 * Drawn nothing for fewer than two headings.
 */
import styles from './ArticleToc.module.css';

export function ArticleToc({ items = [], title = 'This article includes' }) {
  if (items.length < 2) return null;
  return (
    <nav className={styles.card} aria-labelledby="article-toc-title">
      <p id="article-toc-title" className={styles.title}>{title}</p>
      <ul className={styles.list}>
        {items.map((it) => <li key={it.id}><a href={`#${it.id}`} className={styles.link}>{it.text}</a></li>)}
      </ul>
    </nav>
  );
}

export default ArticleToc;
