/**
 * HubHero (sections, story 7.2): the top of a hub page on the lilac band
 * (Concerns "What's on your mind?", Figma 10312:10464; the Blog hub's is its
 * blue sibling, 6.2): the headline, its line, a slot for the search field,
 * the round illustration, and the page's white curve under it.
 *
 *   <HubHero title="…" lead="…" art={{ src, alt }}>{<HubSearch …/>}</HubHero>
 *
 * The headline is an h2 by default: a hub page keeps its own h1 (the Concerns
 * hub's is visually hidden); `headingLevel={0}` makes it a plain paragraph.
 * HubSearch is the field (a filter: it never submits).
 *
 * The Blog hub's look (Figma 10312:11057, story 6.2): `tone="blue"` (Figma
 * blue-100, copy 14 apart from 24 px down, the 260 px circle, the curve 63 px
 * up), the headline as Figma's wordmark picture (`wordmark={{ src, width,
 * height }}`, `title` its alt text) and a `kicker` line under it in blue-700.
 * `titleId` (default "hub-title") names the headline, for two heroes on a page (the kit).
 *
 * Careers v2's look (Figma 10312:10073, story 6.3): `tone="warm"` (surface-warm,
 * copy 32 / 28 / 20, the 300 px circle on cream with the team photo framed as
 * Figma frames it: `art.position`, an object-position).
 */
import clsx from 'clsx';
import styles from './HubHero.module.css';

export function HubHero({ title, lead, art, headingLevel = 2, tone, kicker, wordmark, titleId = 'hub-title', children }) {
  const H = headingLevel ? `h${headingLevel}` : 'p';
  const blue = tone === 'blue';
  const warm = tone === 'warm';
  const size = blue ? 260 : warm ? 300 : 280;
  return (
    <section className={clsx(styles.hero, blue && styles.blue, warm && styles.warm)} aria-labelledby={titleId}>
      <div className={styles.copy}>
        <H id={titleId} className={wordmark?.src ? styles.wordmark : styles.title}>
          {wordmark?.src
            ? <img src={wordmark.src} alt={title} width={wordmark.width} height={wordmark.height} style={{ width: wordmark.width, height: wordmark.height }} />
            : title}
        </H>
        {kicker ? <p className={styles.kicker}>{kicker}</p> : null}
        {lead ? <p className={styles.lead}>{lead}</p> : null}
        {children}
      </div>
      {art?.src ? (
        <div className={styles.art}>
          <span className={styles.circle}>
            <img src={art.src} alt={art.alt || ''} width={size} height={size} style={{ width: size, height: size, ...(art.position ? { objectPosition: art.position } : {}) }} fetchPriority="high" />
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
