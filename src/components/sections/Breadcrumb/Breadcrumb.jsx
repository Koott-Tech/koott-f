/**
 * Breadcrumb (sections, story 7.1): "Individual / Anxiety" above a condition
 * page's heading (Figma 10346:7605). The last item is the page itself.
 *
 *   <Breadcrumb items={[{ label: 'Individual' }, { label: 'Anxiety' }]} />
 *
 * An item with `href` is a link. Drawn nothing when there are no items.
 */
import Link from 'next/link';
import styles from './Breadcrumb.module.css';

export function Breadcrumb({ items = [] }) {
  if (!items.length) return null;
  return (
    <nav aria-label="Breadcrumb" className={styles.crumbs}>
      <ol className={styles.list}>
        {items.map((it, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${it.label}-${i}`} className={styles.item}>
              {it.href && !last
                ? <Link href={it.href} className={styles.link}>{it.label}</Link>
                : <span className={last ? styles.current : styles.link} aria-current={last ? 'page' : undefined}>{it.label}</span>}
              {last ? null : <span aria-hidden="true" className={styles.sep}>/</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default Breadcrumb;
