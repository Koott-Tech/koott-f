/**
 * NumberedList (sections, story 7.1): a numbered list with Figma's lime number
 * badges ("Body · When to seek help" 10347:7744; the Kochi counselling types):
 * the number, the item's title, its line.
 *
 *   <NumberedList items={[{ title: 'Constant Worry', body: '…' }]} />
 */
import styles from './NumberedList.module.css';

export function NumberBadge({ n, children }) {
  return <span className={styles.badge} aria-hidden="true">{children ?? n}</span>;
}

export function NumberedList({ items = [] }) {
  if (!items.length) return null;
  return (
    <ol className={styles.list}>
      {items.map((it, i) => (
        <li key={`${it.title}-${i}`} className={styles.item}>
          <NumberBadge n={i + 1} />
          <div className={styles.text}>
            {it.title ? <h3 className={styles.title}>{it.title}</h3> : null}
            {it.body ? <p className={styles.body}>{it.body}</p> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

export default NumberedList;
