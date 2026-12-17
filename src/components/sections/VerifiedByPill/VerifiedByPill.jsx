/**
 * VerifiedByPill (sections, story 7.1): who checked the page's content (Figma
 * 10374:28651): a face, "Verified by" with the lime badge, the name and a role
 * chip, on a warm pill.
 *
 *   <VerifiedByPill name="Shuhaima Hanna Katti" role="Health Psychologist" photo="/design/service/verifier.webp" />
 *
 * Drawn nothing without a name.
 */
import styles from './VerifiedByPill.module.css';

export function VerifiedByPill({ name, role, photo }) {
  if (!name) return null;
  return (
    <div className={styles.pill}>
      {photo ? (
        <span className={styles.face}>
          <img src={photo} alt="" width={52} height={52} style={{ width: 52, height: 52 }} />
        </span>
      ) : null}
      <div className={styles.text}>
        <p className={styles.by}>
          Verified by
          <img src="/design/service/verified.svg" alt="" width={14} height={14} style={{ width: 14, height: 14 }} />
        </p>
        <p className={styles.who}>
          <span className={styles.name}>{name}</span>
          {role ? <span className={styles.role}>{role}</span> : null}
        </p>
      </div>
    </div>
  );
}

export default VerifiedByPill;
