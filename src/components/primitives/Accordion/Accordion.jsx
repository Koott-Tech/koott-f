'use client';

import clsx from 'clsx';
import { Button as AriaButton, Disclosure, DisclosureGroup, DisclosurePanel, Heading } from 'react-aria-components';
import { Icon } from '../Icon';
import styles from './Accordion.module.css';

/**
 * The one accordion (story 1.4; react-aria `DisclosureGroup` + `Disclosure`),
 * for FAQs. Several rows can be open at once; each question is a button
 * (Enter and Space open and close it) inside a heading; the chevron turns
 * 180° when open.
 *
 *   <Accordion aria-label="Questions about sessions">
 *     <AccordionItem id="length" question="How long is a session?">Fifty minutes, online.</AccordionItem>
 *   </Accordion>
 *
 * Accordion props: `allowsMultipleExpanded` (default true), `expandedKeys` /
 * `defaultExpandedKeys` / `onExpandedChange`, `isDisabled`.
 * AccordionItem props: `id`, `question`, children (the answer),
 * `headingLevel` (3), `isDisabled`, `indicator` ('chevron', the default, or
 * 'plus': a "+" that reads "−" when open, as the service pages' FAQ and
 * hospital rows draw it, story 7.1).
 *
 * Motion (D7b, MO2 gaps 14–15): the panel opens and closes on .km-collapse
 * (grid rows over 240 ms, the answer fading with it); react-aria waits for that
 * transition before it hides the panel. The chevron turns on .km-turn. Under
 * reduced motion the height snaps and the answer still fades.
 */
export function Accordion({ allowsMultipleExpanded = true, className, children, ...rest }) {
  return (
    <DisclosureGroup allowsMultipleExpanded={allowsMultipleExpanded} className={clsx(styles.accordion, className)} {...rest}>
      {children}
    </DisclosureGroup>
  );
}

export function AccordionItem({ id, question, headingLevel = 3, isDisabled, indicator = 'chevron', className, children }) {
  return (
    <Disclosure id={id} isDisabled={isDisabled} className={clsx(styles.item, className)}>
      <Heading level={headingLevel} className={styles.heading}>
        <AriaButton slot="trigger" className={styles.trigger}>
          <span>{question}</span>
          {indicator === 'plus'
            ? <span aria-hidden="true" className={styles.plus} data-accordion-plus="" />
            : <Icon name="chevron-down" size={20} tone="muted" className={clsx(styles.chevron, 'km-turn')} />}
        </AriaButton>
      </Heading>
      <DisclosurePanel className={clsx(styles.panel, 'km-collapse')}>
        <div>
          <div className={styles.answer}>{children}</div>
        </div>
      </DisclosurePanel>
    </Disclosure>
  );
}

export default Accordion;
