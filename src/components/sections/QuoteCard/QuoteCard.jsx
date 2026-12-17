/**
 * QuoteCard (sections, story 7.1): a pull quote on the warm surface ("Pull
 * quote" 10347:8020 at 24, 10348:8550 at 18).
 *
 *   <QuoteCard text="…" />            size "md" (18), the city pages
 *   <QuoteCard text="…" size="lg" />  24, the condition pages
 *   <QuoteCard title="…" text="…" />  a card with its own heading
 */
import clsx from 'clsx';
import styles from './QuoteCard.module.css';

export function QuoteCard({ title, text, size = 'md' }) {
  if (!text && !title) return null;
  return (
    <div className={clsx(styles.card, styles[size])}>
      {title ? <h3 className={styles.title}>{title}</h3> : null}
      {text ? <p className={styles.text}>{text}</p> : null}
    </div>
  );
}

export default QuoteCard;
