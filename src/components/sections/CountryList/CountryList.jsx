/**
 * CountryList (sections, D6.4a): "Our Locations" on the Locations hub (Figma
 * 10457:8116): a centred heading and line, then one row per country: its flag
 * on a tinted tile, its name, the languages line and a chevron.
 *
 *   <CountryList title="…" subtitle="…" groups={[{ id, name, flag, tint, languages,
 *     pages: [{ label, href }] }]} />
 *
 * A country with one page is that page's link. A country with several (India,
 * the UAE, Canada) is a heading row, and its pages follow it as rows of their
 * own, each a link with the chevron. A country with no page is left out (no
 * link to a page that does not exist). `tint` is 'lime' | 'blue' | 'violet' |
 * 'pink' | 'cream' (Figma's tile colours).
 */
import Image from 'next/image';
import Link from 'next/link';
import clsx from 'clsx';
import styles from './CountryList.module.css';

const Chevron = () => (
  <Image className={styles.chevron} src="/design/hubs/chevron-right.svg" alt="" width={18} height={18} style={{ width: 18, height: 18 }} unoptimized />
);

function Head({ g }) {
  return (
    <>
      <span className={clsx(styles.flag, styles[g.tint])} aria-hidden="true">{g.flag}</span>
      <span className={styles.names}>
        <span className={styles.name}>{g.name}</span>
        {g.languages ? <span className={styles.languages}>{g.languages}</span> : null}
      </span>
    </>
  );
}

export function CountryList({ title, subtitle, groups = [] }) {
  const list = (groups || []).map((g) => ({ ...g, pages: (g.pages || []).filter((p) => p?.label && p?.href) }))
    .filter((g) => g.pages.length);
  if (!list.length) return null;
  return (
    <section className={styles.section} aria-labelledby="country-list-title" id="countries">
      <div className={styles.head}>
        <h2 id="country-list-title" className={styles.title}>{title}</h2>
        {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
      </div>
      <ul className={styles.countries}>
        {list.map((g) => (
          <li key={g.id || g.name} className={styles.country}>
            {g.pages.length === 1 ? (
              <Link href={g.pages[0].href} className={styles.row} aria-label={`${g.name}: ${g.pages[0].label}`}>
                <Head g={g} />
                <Chevron />
              </Link>
            ) : (
              <>
                <h3 className={styles.row}><Head g={g} /></h3>
                <ul className={styles.pages}>
                  {g.pages.map((p) => (
                    <li key={p.href}>
                      <Link href={p.href} className={styles.page}>
                        <span>{p.label}</span>
                        <Chevron />
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default CountryList;
