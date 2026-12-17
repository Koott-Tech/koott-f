'use client';

/**
 * HospitalAccordion (sections, story 7.1): the hospitals a city page names,
 * as Figma's quiet rows with a "+" (10369:7928), on the shared Accordion
 * (several open at once). A row opens to a link that finds the hospital on
 * Google Maps; the pages carry no more about each one (held, see story 7.1).
 *
 *   <HospitalAccordion aria-label="Top Psychiatric Hospitals in Dubai" items={['American Hospital Dubai', …]} />
 */
import { Accordion, AccordionItem } from '@/components/primitives/Accordion';
import styles from './HospitalAccordion.module.css';

export const mapsHref = (name) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}`;

export function HospitalAccordion({ items = [], 'aria-label': ariaLabel = 'Hospitals' }) {
  if (!items.length) return null;
  return (
    <Accordion className={styles.list} aria-label={ariaLabel}>
      {items.map((name, i) => (
        <AccordionItem key={name} id={`hospital-${i}`} question={name} indicator="plus" className={styles.row}>
          <a href={mapsHref(name)} target="_blank" rel="noopener noreferrer" className={styles.link}>Open in Google Maps</a>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

export default HospitalAccordion;
