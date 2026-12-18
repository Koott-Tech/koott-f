'use client';

import clsx from 'clsx';
import {
  Tab as AriaTab, TabList as AriaTabList, TabPanel as AriaTabPanel, Tabs as AriaTabs,
  SelectionIndicator, composeRenderProps,
} from 'react-aria-components';
import { canSlide } from '@/lib/canSlide';
import styles from './Tabs.module.css';

/**
 * Underline tabs (story 1.3; react-aria `Tabs`). One Tab stop on the list; the
 * arrow keys move between tabs. When a tab filters content, keep it in the URL
 * (`?tab=`, EX-11): pass selectedKey / onSelectionChange.
 *
 *   <Tabs defaultSelectedKey="about">
 *     <TabList aria-label="Therapist">
 *       <Tab id="about">About</Tab>
 *       <Tab id="reviews">Reviews</Tab>
 *     </TabList>
 *     <TabPanel id="about">…</TabPanel>
 *     <TabPanel id="reviews">…</TabPanel>
 *   </Tabs>
 *
 * Motion (D7b, MO2 gap 19): the 2px indicator slides from the old tab to the
 * new one (react-aria SelectionIndicator, `translate` over 200 ms), and a panel
 * fades in with .km-swap when it is shown. Under reduced motion the indicator
 * moves at once and the panel keeps its fade.
 */
export function Tabs({ className, ...rest }) {
  return <AriaTabs className={clsx(styles.tabs, className)} {...rest} />;
}

export function TabList({ className, ...rest }) {
  return <AriaTabList className={clsx(styles.list, className)} {...rest} />;
}

export function Tab({ className, children, ...rest }) {
  const slide = canSlide();
  return (
    <AriaTab className={clsx(styles.tab, className)} {...rest}>
      {composeRenderProps(children, (c) => (
        <>
          {c}
          {slide ? <SelectionIndicator className={styles.indicator} /> : null}
        </>
      ))}
    </AriaTab>
  );
}

/** A tab's panel (also Segmented's): it fades in with .km-swap each time it is shown. */
export function TabPanel({ className, ...rest }) {
  return <AriaTabPanel className={clsx(styles.panel, 'km-swap', className)} {...rest} />;
}

export default Tabs;
