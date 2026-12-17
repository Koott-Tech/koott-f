/**
 * HelplineCard (sections, story 7.1): emergency numbers on the pink card
 * ("Emergency helplines" 10369:7942): the heading, its line, the lead-in, a
 * white row per number (a call link), then the closing lines.
 *
 *   <HelplineCard title="…" body="…" lead="If you're in an emergency, reach out to:"
 *     lines={[{ label: "Dubai Mental Health Center's Helpline:", number: '800-4673 (800-HOPE)' }]}
 *     notes={['…']} closing="Remember: …" />
 *
 * Drawn nothing without numbers.
 */
import styles from './HelplineCard.module.css';

const telOf = (number) => `tel:${String(number).split('(')[0].replace(/[^0-9+]/g, '')}`;

export function HelplineCard({ title, body, lead, lines = [], notes = [], closing }) {
  if (!lines.length) return null;
  return (
    <div className={styles.card}>
      {title ? <h3 className={styles.title}>{title}</h3> : null}
      {body ? <p className={styles.small}>{body}</p> : null}
      {lead ? <p className={styles.lead}>{lead}</p> : null}
      <ul className={styles.lines}>
        {lines.map((l) => (
          <li key={l.number} className={styles.line}>
            <span aria-hidden="true">📞</span>
            <a href={telOf(l.number)} className={styles.call}>
              <span className={styles.label}>{l.label}</span>
              <span className={styles.number}>{l.number}</span>
            </a>
          </li>
        ))}
      </ul>
      {notes.map((n) => <p key={n} className={styles.small}>{n}</p>)}
      {closing ? <p className={styles.closing}>{closing}</p> : null}
    </div>
  );
}

export default HelplineCard;
