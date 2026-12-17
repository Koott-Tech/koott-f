'use client';

/**
 * FaqSection (sections, story 7.1): "FAQ's" (Figma 10347:8044): the questions
 * as hairline rows with "+" / "−", on the shared Accordion (several open at
 * once; Enter and Space open and close). Every answer is in the page's HTML.
 *
 *   <FaqSection title="FAQ’s" items={[{ q, a }]} />     `a` a line, or a list of paragraphs
 *
 * Drawn nothing without items.
 */
import { Accordion, AccordionItem } from '@/components/primitives/Accordion';
import styles from './FaqSection.module.css';

export function FaqSection({ title = 'FAQ’s', intro, items = [] }) {
  if (!items.length) return null;
  return (
    <section className={styles.section} aria-labelledby="faq-title">
      <div className={styles.column}>
        <h2 id="faq-title" className={styles.title}>{title}</h2>
        {intro ? <p className={styles.intro}>{intro}</p> : null}
        <Accordion className={styles.faq} aria-label={title}>
          {items.map((f, i) => (
            <AccordionItem key={`faq-${i}`} id={`faq-${i}`} question={f.q} indicator="plus" className={styles.item}>
              {[].concat(f.a || []).map((a, j) => <p key={`a-${j}`}>{a}</p>)}
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}

export default FaqSection;
