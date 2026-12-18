/**
 * Breadcrumb (sections, story 7.1): "Individual / Anxiety" above a condition
 * page's heading (Figma 10346:7605). The last item is the page itself.
 *
 *   <Breadcrumb items={[{ label: 'Individual' }, { label: 'Anxiety' }]} />
 *
 * An item with `href` is a link. Drawn nothing when there are no items.
 *
 * `lastIsPage={false}` (a blog post's "Blog / Anxiety", Figma 10312:11487,
 * story 6.2): the last item is where the page sits, not the page itself; it
 * keeps the current item's colour but is a link when it has `href`, and
 * carries no aria-current.
 *
 * `separator` (D6.4a): the marketing hubs draw "Home › Experts" (Figma
 * 10456:8115); the default stays "/".
 */
import Link from 'next/link';
import styles from './Breadcrumb.module.css';

export function Breadcrumb({ items = [], lastIsPage = true, separator = '/', className }) {
  if (!items.length) return null;
  return (
    <nav aria-label="Breadcrumb" className={className ? `${styles.crumbs} ${className}` : styles.crumbs}>
      <ol className={styles.list}>
        {items.map((it, i) => {
          const last = i === items.length - 1;
          const page = last && lastIsPage;
          return (
            <li key={`${it.label}-${i}`} className={styles.item}>
              {it.href && !page
                ? <Link href={it.href} className={last ? styles.current : styles.link}>{it.label}</Link>
                : <span className={last ? styles.current : styles.link} aria-current={page ? 'page' : undefined}>{it.label}</span>}
              {last ? null : <span aria-hidden="true" className={styles.sep}>{separator}</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default Breadcrumb;
