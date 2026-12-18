'use client';

/**
 * FaqSection (sections, story 7.1): "FAQ's" (Figma 10347:8044): the questions
 * as hairline rows with "+" / "−", on the shared Accordion (several open at
 * once; Enter and Space open and close). Every answer is in the page's HTML.
 *
 *   <FaqSection title="FAQ’s" items={[{ q, a }]} />     `a` a line, or a list of paragraphs
 *   <FaqSection title={null} label="Frequently Asked Questions" className={…} items={…} />
 *                     no heading of its own (story 6.1: /faq, whose PageHead holds the h1),
 *                     so each question is an h2 rather than an h3;
 *                     `label` names the section and the list, `className` goes on the section
 *
 * `more` (D6.4a): the marketing hubs' "View All FAQs" link under the list
 * (Figma 10456:8549): { label, href }.
 *
 * Drawn nothing without items.
 */
import Image from 'next/image';
import Link from 'next/link';
import clsx from 'clsx';
import { Accordion, AccordionItem } from '@/components/primitives/Accordion';
import styles from './FaqSection.module.css';

export function FaqSection({ title = 'FAQ’s', intro, items = [], label, className, more = null }) {
  if (!items.length) return null;
  const name = label ?? title;
  return (
    <section
      className={clsx(styles.section, className)}
      {...(title === null ? { 'aria-label': name } : { 'aria-labelledby': 'faq-title' })}
    >
      <div className={styles.column}>
        {title === null ? null : <h2 id="faq-title" className={styles.title}>{title}</h2>}
        {intro ? <p className={styles.intro}>{intro}</p> : null}
        <Accordion className={styles.faq} aria-label={name}>
          {items.map((f, i) => (
            <AccordionItem key={`faq-${i}`} id={`faq-${i}`} question={f.q} headingLevel={title === null ? 2 : 3} indicator="plus" className={styles.item}>
              {[].concat(f.a || []).map((a, j) => <p key={`a-${j}`}>{a}</p>)}
            </AccordionItem>
          ))}
        </Accordion>
        {more?.href && more?.label ? (
          <Link href={more.href} className={styles.more}>
            <span>{more.label}</span>
            <Image src="/design/hubs/arrow-right.svg" alt="" width={18} height={18} style={{ width: 18, height: 18 }} unoptimized />
          </Link>
        ) : null}
      </div>
    </section>
  );
}

export default FaqSection;
