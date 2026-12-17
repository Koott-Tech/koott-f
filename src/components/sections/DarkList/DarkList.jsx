/**
 * DarkList (sections, story 7.1): points on a forest card, each after a lime
 * dot ("Key points" 10347:7978 on the condition pages; the Kochi and Dubai
 * bullet cards). An item with a title shows it in lime above its line; an
 * `intro` line may sit under the heading.
 *
 *   <DarkList title="Benefits of online counselling with Koott:" items={[{ title: 'Safe Space to Share', body: '…' }, { body: '…' }]} />
 */
import styles from './DarkList.module.css';

export function DarkList({ title, intro, items = [] }) {
  if (!items.length) return null;
  return (
    <div className={styles.card}>
      {title ? <h3 className={styles.heading}>{title}</h3> : null}
      {intro ? <p className={styles.intro}>{intro}</p> : null}
      <ul className={styles.list}>
        {items.map((it, i) => (
          <li key={`${it.title || it.body}-${i}`} className={styles.item}>
            <img src="/design/service/chevron-lime.svg" alt="" width={7} height={16} style={{ width: 7, height: 16 }} className={styles.dot} />
            <p className={styles.text}>
              {it.title ? <span className={styles.title}>{it.title}</span> : null}
              {it.body ? <span className={styles.body}>{it.body}</span> : null}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default DarkList;
