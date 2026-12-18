/**
 * CompanyCard (sections, story 6.1; X5): About's address card (Figma
 * 10307:8536): the company's name and address, then rows of a label and a
 * value (email, phone, directions), each value a link.
 *
 *   <CompanyCard name="Koott Care Pvt Ltd" address={['Office 101, …', 'Calicut, …']}
 *                rows={[{ label: 'Email', value: 'care@koott.in', href: 'mailto:…', underline, external }]} />
 *
 * About passes the support email and number from lib/contact. A server component.
 */
import clsx from 'clsx';
import styles from './CompanyCard.module.css';

export function CompanyCard({ name, address = [], rows = [] }) {
  return (
    <section className={styles.wrap} aria-label={name}>
      <div className={styles.card}>
        <div className={styles.address}>
          <p className={styles.name}>{name}</p>
          <address className={styles.lines}>{address.map((l) => <span key={l}>{l}</span>)}</address>
        </div>
        <hr className={styles.divider} />
        <dl className={styles.rows}>
          {rows.map((r) => (
            <div key={r.label} className={styles.row}>
              <dt className={styles.label}>{r.label}</dt>
              <dd className={styles.value}>
                <a
                  href={r.href}
                  className={clsx(r.underline && styles.underline)}
                  {...(r.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                >
                  {r.value}
                </a>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

export default CompanyCard;
