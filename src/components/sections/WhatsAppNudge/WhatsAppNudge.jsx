/**
 * WhatsAppNudge (sections, story 7.2): "Not sure who to choose? Ask our care
 * team on WhatsApp." with a "Chat" pill, on the warm card (Figma 10312:10922;
 * also Online therapy and the Blog hub, 6.2). The pill opens WhatsApp
 * (lib/contact) in a new tab unless `action.external` is false.
 *
 *   <WhatsAppNudge title="…" text="…" action={{ label: 'Chat', href: whatsappUrl() }} />
 *
 * Drawn nothing without a title.
 */
import styles from './WhatsAppNudge.module.css';

export function WhatsAppNudge({ title, text, action }) {
  if (!title) return null;
  const external = action?.external !== false;
  return (
    <section className={styles.section} aria-label={title}>
      <div className={styles.card}>
        <span className={styles.icon} aria-hidden="true">
          <img src="/design/concerns/whatsapp.webp" alt="" width={27} height={27} style={{ width: 26.81, height: 26.87 }} />
        </span>
        <div className={styles.text}>
          <p className={styles.title}>{title}</p>
          {text ? <p className={styles.line}>{text}</p> : null}
        </div>
        {action?.href ? (
          <a
            href={action.href}
            className={styles.action}
            {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          >
            {action.label}
          </a>
        ) : null}
      </div>
    </section>
  );
}

export default WhatsAppNudge;
