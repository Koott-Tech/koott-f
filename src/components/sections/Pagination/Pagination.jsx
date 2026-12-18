/**
 * Pagination (sections, story 6.2): the Blog hub's numbered pages (Figma
 * 10312:11158): 40 px circles, the current page forest with a white number, the
 * others on the quiet surface; left-out pages as "…". Every number is a link
 * (page 1 is the bare address); the current one is marked aria-current.
 *
 *   <Pagination current={1} total={12} hrefFor={(n) => (n > 1 ? `/blog?page=${n}` : '/blog')} />
 *
 * Drawn nothing for one page. lib/blog/page's pageItems picks the numbers.
 */
import Link from 'next/link';
import clsx from 'clsx';
import { pageItems } from '@/lib/blog/page';
import styles from './Pagination.module.css';

export function Pagination({ current, total, hrefFor, label = 'Pages' }) {
  if (!(total > 1)) return null;
  return (
    <nav aria-label={label} className={styles.nav}>
      <ol className={styles.list}>
        {pageItems(current, total).map((n, i) => (
          <li key={n === 'gap' ? `gap-${i}` : n}>
            {n === 'gap'
              ? <span className={clsx(styles.item, styles.gap)} aria-hidden="true">…</span>
              : (
                <Link
                  href={hrefFor(n)}
                  className={clsx(styles.item, n === current && styles.current)}
                  aria-current={n === current ? 'page' : undefined}
                  aria-label={`Page ${n}`}
                >
                  {n}
                </Link>
              )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export default Pagination;
