/**
 * HubHero (sections, story 7.2): the top of a hub page on the lilac band
 * (Concerns "What's on your mind?", Figma 10312:10464; the Blog hub's is its
 * blue sibling, 6.2): the headline, its line, a slot for the search field,
 * the round illustration, and the page's white curve under it.
 *
 *   <HubHero title="…" lead="…" art={{ src, alt }}>{<HubSearch …/>}</HubHero>
 *
 * The headline is an h2 by default: a hub page keeps its own h1 (the Concerns
 * hub's is visually hidden). HubSearch is the field (a filter: it never submits).
 */
import styles from './HubHero.module.css';

export function HubHero({ title, lead, art, headingLevel = 2, children }) {
  const H = `h${headingLevel}`;
  return (
    <section className={styles.hero} aria-labelledby="hub-title">
      <div className={styles.copy}>
        <H id="hub-title" className={styles.title}>{title}</H>
        {lead ? <p className={styles.lead}>{lead}</p> : null}
        {children}
      </div>
      {art?.src ? (
        <div className={styles.art}>
          <span className={styles.circle}>
            <img src={art.src} alt={art.alt || ''} width={280} height={280} style={{ width: 280, height: 280 }} fetchPriority="high" />
          </span>
        </div>
      ) : null}
      <img className={styles.curve} src="/design/service/curve-edge.svg" alt="" width={900} height={220} style={{ width: 900, height: 220 }} />
    </section>
  );
}

/**
 * The hub's search field: a labelled search box on the white pill. Controlled
 * (`value`, `onChange(text)`); Enter calls `onSubmit` and never reloads the page.
 */
export function HubSearch({ id = 'hub-search', label, placeholder, value, onChange, onSubmit }) {
  return (
    <form
      role="search"
      className={styles.search}
      onSubmit={(e) => { e.preventDefault(); onSubmit?.(); }}
    >
      <label htmlFor={id} className={styles.visuallyHidden}>{label}</label>
      <input
        id={id}
        type="search"
        className={styles.input}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        autoComplete="off"
        enterKeyHint="search"
      />
    </form>
  );
}

export default HubHero;
