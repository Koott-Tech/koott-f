/**
 * TeamList (sections, story 6.1): About's "The people behind Koott" (Figma
 * 10183:13996): the heading and line, the founder on a warm card, then the
 * team as rows (photo, name, role) with a hairline between them.
 *
 *   <TeamList title="…" lead="…" founder={{ name, role, photo }} people={[{ name, role, photo }]} />
 *
 * Photos sit beside the names they show (alt=""); an empty one is Figma's
 * lime-100 tile. A server component.
 */
import styles from './TeamList.module.css';

function Avatar({ src }) {
  return (
    <span className={styles.avatar}>
      {src ? <img src={src} alt="" loading="lazy" width={56} height={56} style={{ width: 56, height: 56 }} /> : null}
    </span>
  );
}

export function TeamList({ id = 'team', title, lead, founder, people = [] }) {
  const titleId = `${id}-title`;
  return (
    <section className={styles.section} aria-labelledby={titleId}>
      <div className={styles.column}>
        <div className={styles.head}>
          <h2 id={titleId} className={styles.title}>{title}</h2>
          {lead ? <p className={styles.lead}>{lead}</p> : null}
        </div>
        {founder ? (
          <div className={styles.founder}>
            <Avatar src={founder.photo} />
            <div className={styles.who}>
              <p className={styles.founderName}>{founder.name}</p>
              {founder.role ? <p className={styles.founderRole}>{founder.role}</p> : null}
            </div>
          </div>
        ) : null}
        {people.length ? (
          <ul className={styles.list}>
            {people.map((p) => (
              <li key={p.name} className={styles.row}>
                <Avatar src={p.photo} />
                <div className={styles.who}>
                  <p className={styles.name}>{p.name}</p>
                  {p.role ? <p className={styles.role}>{p.role}</p> : null}
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}

export default TeamList;
