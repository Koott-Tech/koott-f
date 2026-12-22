/**
 * TextSection (sections, story 7.1): a heading and its paragraphs, the body
 * text of the 12 Dec Figma ("Body · What is Anxiety" 10347:7506, the Kochi
 * and Dubai body sections), with any parts that follow (lists, cards) as
 * children, in a 720 column.
 *
 *   <TextSection title="What is Anxiety?" paragraphs={['…']}>{optional parts}</TextSection>
 *   <TextSection tone="warm" …/>        on the warm band (Dubai's alternate sections)
 *
 * `id` lets a button elsewhere on the page scroll to the section, clear of the fixed header.
 * Each paragraph may carry a sub-heading instead: { h3: '…' }. Drawn nothing
 * with neither title, paragraphs nor children.
 */
import clsx from 'clsx';
import styles from './TextSection.module.css';

export function TextSection({ title, subtitle, paragraphs = [], tone, headingLevel = 2, children, id, 'aria-label': ariaLabel }) {
  const hasChildren = Array.isArray(children) ? children.some(Boolean) : Boolean(children);
  if (!title && !paragraphs.length && !hasChildren) return null;
  const H = `h${headingLevel}`;
  return (
    <section id={id} className={clsx(styles.section, tone && styles[tone])} aria-label={title ? undefined : ariaLabel}>
      <div className={styles.column}>
        {title ? <H className={styles.title}>{title}</H> : null}
        {subtitle ? <p className={styles.para}>{subtitle}</p> : null}
        {paragraphs.map((p, i) => (typeof p === 'string'
          ? <p key={`p-${i}`} className={styles.para}>{p}</p>
          : <h3 key={`h-${i}`} className={styles.sub}>{p.h3}</h3>))}
        {children}
      </div>
    </section>
  );
}

export default TextSection;
