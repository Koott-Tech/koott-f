import styles from './kit.module.css';

/** One part's block on the kit page: an h2 (the part's name), a note, the states. */
export function Section({ id, title, note, children }) {
  return (
    <section className={styles.section} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className={styles.h2}>{title}</h2>
      {note ? <p className={styles.note}>{note}</p> : null}
      {children}
    </section>
  );
}

/** A captioned row of examples. */
export function Labelled({ label, children }) {
  return (
    <div className={styles.labelled}>
      <span className={styles.cap}>{label}</span>
      <div className={styles.row}>{children}</div>
    </div>
  );
}
